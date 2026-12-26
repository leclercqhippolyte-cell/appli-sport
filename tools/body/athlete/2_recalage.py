"""Recale le corps MakeHuman (repos) sur la peau de l'atlas BodyParts3D : sortie fit.npz (position de chaque sommet dans l'atlas)."""
import sys,json,os,numpy as np
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
import mhload; from glb import glb
from scipy.spatial import cKDTree
import scipy.sparse as sp, scipy.sparse.linalg as sl
D=np.load('b/base.npz'); V=D['V']; F=D['F']; W=D['W']; names=[str(x) for x in D['names']]; H=D['H']; T=D['T']   # mètres, sol 0, triangles corps
J,a=glb('dec_anatomy-male.glb'); n=[x for x in J['nodes'] if x.get('name')=='skin' and 'mesh' in x][0]; p=J['meshes'][n['mesh']]['primitives'][0]
S=a(p['attributes']['POSITION']).astype(float)*n['scale']+n['translation']; SN=a(p['attributes']['NORMAL']).astype(float); SF=a(p['indices']).reshape(-1,3)
SN/=np.linalg.norm(SN,axis=1,keepdims=True)+1e-9
c={x['key']:x.get('anchor') for x in json.load(open('npm/abussola-med-models/package/catalog.json'))}
sk={m['label']:m['center'] for m in json.load(open('npm/abussola-med-models/package/detail/skeleton-catalog.json'))}
ix={k:i for i,k in enumerate(names)}
A=lambda k:np.array(k,float)
el,hip,kn,an=[A(c[k]) for k in('elbow_l','hip_l','knee_l','ankle_l')]
wr=(A(sk['Left lunate'])+A(sk['Left scaphoid']))/2; hm=A(sk['Left third metacarpal bone'])
hu=A(sk['Left humerus']); sh=hu+(hu-el)*0.93; sh[0]-=0.012
clav=A(sk['Left clavicle']); 
if __name__=='__main__': print('sh',sh,'el',el,'wr',wr,'hip',hip,'kn',kn,'an',an)
J2,a2=glb('dec_muscles-male.glb'); n2=J2['nodes'][0]; p2=J2['meshes'][0]['primitives'][0]
Pm=a2(p2['attributes']['POSITION']).astype(float)*n2['scale']+n2['translation']; pk=n2['extras']['parts']; mc=json.load(open('npm/abussola-med-models/package/detail/muscles-catalog.json')); k_=[m['key'] for m in mc if m['label']=='Sternocostal part of left pectoralis major'][0]
q_=Pm[np.round(a2(p2['attributes']['_PART'])[:,0]).astype(int)==pk.index(k_)]; PB=float(q_[(q_[:,0]>.05)&(q_[:,0]<.1),1].min()); print('bas du pectoral (atlas)',PB)
# cible des os : tête -> position dans l'atlas ; tronc : interpolation linéaire par hauteur
mh=lambda n:H[ix[n]]
yk=[mh('thigh.L')[1],1.312,mh('neck01')[1],1.8172]; ya=[hip[1],PB,sk['Seventh cervical vertebra'][1]+.005,1.719]
fy=lambda y:np.interp(y,yk,ya)
def torso(P):
    s=(ya[1]-ya[0])/(yk[1]-yk[0]); q=np.empty_like(P); q[:,1]=np.interp(P[:,1],[0]+yk,[ya[0]-yk[0]*s]+ya)
    q[:,0]=P[:,0]*0.88; q[:,2]=(P[:,2]-0.02)*0.88-0.02; return q
def seg(P,h0,t0,h1,t1,ref0,ref1,rad):
    def fr(d,r):
        d=d/np.linalg.norm(d); r=r-d*r.dot(d); r/=np.linalg.norm(r); return np.stack([d,r,np.cross(d,r)])
    R0,R1=fr(t0-h0,ref0),fr(t1-h1,ref1); q=(P-h0)@R0.T; q[:,0]*=np.linalg.norm(t1-h1)/np.linalg.norm(t0-h0); q[:,1:]*=rad; return q@R1+h1
out=np.zeros_like(V); mir=lambda v:v*np.array([-1,1,1.])
Z=np.array([0,0,1.])
for i,nm in enumerate(names):
    w=W[:,i]
    if not (w>0).any(): continue
    side=nm[-2:] if nm[-2:] in('.L','.R') else ''; m=mir if side=='.R' else (lambda v:v); b=nm[:-2] if side else nm
    P=m(V)
    if b in('upperarm',): q=seg(P,mh('upperarm.L'),mh('forearm.L'),sh,el,A([1,1,0]),A([1,0,0]),.85)
    elif b.startswith('forearm'): q=seg(P,mh('forearm.L'),mh('hand.L'),el,wr,A([1,1,0]),A([1,0,.0]),.85)
    elif b.startswith(('hand','finger')): q=seg(P,mh('hand.L'),T[ix['hand.L']],wr,hm,A([1,1,0]),A([1,0,0]),.85)
    elif b=='thigh': q=seg(P,mh('thigh.L'),mh('shin.L'),hip,kn,Z,Z,.88)
    elif b=='shin': q=seg(P,mh('shin.L'),mh('foot.L'),kn,an,Z,Z,.88)
    elif b in('foot','toes'): q=(P-mh('foot.L'))*.93+an
    else: q=torso(P)
    out+=w[:,None]*m(q)
# recalage élastique : point le plus proche de normale compatible, déplacement régularisé
n=len(V); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); M=sp.coo_matrix((np.ones(len(E)),(E[:,0],E[:,1])),(n,n)).tocsr(); M=((M+M.T)>0).astype(float)
L=sp.diags(np.asarray(M.sum(1)).ravel())-M
def nor(X):
    N=np.zeros_like(X); f=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]])
    for k in range(3): np.add.at(N,F[:,k],f)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
used=np.zeros(n,bool); used[F.ravel()]=True
hf=W[:,[i for i,x in enumerate(names) if x.startswith(('hand','finger','foot','toes','head','neck'))]].sum(1)
kt=cKDTree(np.hstack([S,SN*.05])); X=out.copy()
for it,lam in enumerate([30,30,15,15,8,8,4,4,2,2,1,1]):
    N=nor(X); d,j=kt.query(np.hstack([X,N*.05])); off=S[j]-X; ok=(np.linalg.norm(off,axis=1)<.09)&((SN[j]*N).sum(1)>.4)&used&(hf<.6)
    w=ok.astype(float); Q=sp.diags(w+1e-4)+lam*L
    X=X+np.stack([sl.spsolve(Q.tocsc(),w*off[:,k]) for k in range(3)],1) if False else X+sl.splu(Q.tocsc()).solve(w[:,None]*off)
    print(it,lam,'écart moyen mm',1000*np.linalg.norm(off[ok],axis=1).mean(),ok.sum()/used.sum())
np.savez('b/fit.npz',X=X,X0=out,N=nor(X))
