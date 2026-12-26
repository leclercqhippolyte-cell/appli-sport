"""Pour chaque texel de peau : muscle de l'atlas situé dessous (rayon vers l'intérieur), normale et profondeur."""
import sys,json,re,numpy as np
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
from glb import glb
import bpy
from mathutils.bvhtree import BVHTree; from mathutils import Vector
TS=int(sys.argv[1]) if len(sys.argv)>1 else 1024
D=np.load('b/base.npz'); fit=np.load('b/fit.npz'); X,XN=fit['X'],fit['N']
cat=json.load(open('npm/abussola-med-models/package/detail/muscles-catalog.json')); lab={m['key']:m['label'] for m in cat}
J,a=glb('dec_muscles-male.glb'); n=J['nodes'][0]; p=J['meshes'][0]['primitives'][0]
P=a(p['attributes']['POSITION']).astype(float)*n['scale']+n['translation']; I=a(p['indices']).reshape(-1,3); part=np.round(a(p['attributes']['_PART'])[:,0]).astype(int)
names=[lab[k] for k in n['extras']['parts']]
bad=[i for i,x in enumerate(names) if re.search('platysma|cricothyroid|colli|sphincter|perineal|hyoid|capitis anterior|Set of .* hand',x)]
fp=part[I[:,0]]; keep=~np.isin(fp,bad); I=I[keep]; fp=fp[keep]
bvh=BVHTree.FromPolygons(P.tolist(),I.tolist())
# normales lissées de l'atlas par sommet
VN=a(p['attributes']['NORMAL']).astype(float)
# texels
import importlib.util
import mhload
M=mhload.load_model('npm/makehuman-data/package/public/data/models/human_full_size.json'); uvs=M['uvs']
tri,tuv=[],[]
for vi,mat,ui in M['faces']:
    if M['mats'][mat]!='body': continue
    q=[(vi[0],ui[0]),(vi[1],ui[1]),(vi[2],ui[2])]; tri.append([c[0] for c in q]); tuv.append([c[1] for c in q])
    if len(vi)==4: tri.append([vi[0],vi[2],vi[3]]); tuv.append([ui[0],ui[2],ui[3]])
tri=np.array(tri); tuv=uvs[np.array(tuv)]
def raster(TS):
    PX,TI,BA=[],[],[]
    for k,t in enumerate(tuv):
        t=t*TS; t=np.stack([t[:,0],TS-t[:,1]],1); lo=np.floor(t.min(0)).astype(int); hi=np.ceil(t.max(0)).astype(int)
        if (hi-lo).max()>400: continue
        xs,ys=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); q=np.stack([xs.ravel()+.5,ys.ravel()+.5],1)
        m=np.array([t[0]-t[2],t[1]-t[2]]).T; det=np.linalg.det(m)
        if abs(det)<1e-9: continue
        l=(q-t[2])@np.linalg.inv(m).T; l=np.column_stack([l,1-l.sum(1)]); ok=(l>=-.02).all(1)&(q>0).all(1)&(q<TS).all(1)
        PX.append(q[ok].astype(int)); TI.append(np.full(ok.sum(),k)); BA.append(l[ok])
    PX,TI,BA=map(np.concatenate,(PX,TI,BA)); key=PX[:,1]*TS+PX[:,0]; _,u=np.unique(key,return_index=True); return PX[u],TI[u],BA[u]
PX,TI,BA=raster(TS)
bl=lambda A:(A[tri[TI]]*BA[:,:,None]).sum(1)
hd=bl(np.stack([D['W'][:,[i for i,x in enumerate(D['names']) if str(x)=='head' or str(x).startswith(('finger','toes'))]].sum(1)]*1,1))[:,0]
O,ON=bl(X),bl(XN); ON/=np.linalg.norm(ON,axis=1,keepdims=True)+1e-9
R0,RN=bl(D['V']),None
n_=len(PX); mid=np.full(n_,-1); dep=np.full(n_,9.); hn=np.zeros((n_,3)); hp=np.zeros((n_,3))
o=O+ON*.02
for i in np.flatnonzero(hd<.5):
    h=bvh.ray_cast(Vector(o[i]),Vector(-ON[i]),.09)
    if h[0] is None: continue
    j=h[2]; mid[i]=fp[j]; dep[i]=h[3]-.02; hp[i]=h[0]
    q=h[0]; A_,B_,C_=P[I[j]]; e0,e1,e2=B_-A_,C_-A_,np.array(q)-A_; d00,d01,d11,d20,d21=e0@e0,e0@e1,e1@e1,e2@e0,e2@e1; dn=d00*d11-d01*d01 or 1e-12; v=(d11*d20-d01*d21)/dn; w=(d00*d21-d01*d20)/dn
    hn[i]=VN[I[j]].T@np.array([1-v-w,v,w])
np.savez('b/ray%d.npz'%TS,PX=PX,TI=TI,BA=BA,mid=mid,dep=dep,hn=hn,hp=hp,R0=R0,O=O,ON=ON,tri=tri,tuv=tuv,names=names)
print(TS,n_,(mid>=0).mean(),np.percentile(dep[mid>=0],[5,25,50,75,95]))
from collections import Counter
print([(names[k],c) for k,c in Counter(mid[mid>=0]).most_common(70)])
