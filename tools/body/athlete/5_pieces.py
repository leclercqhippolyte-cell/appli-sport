"""Pièces (corps, yeux, sourcils, cils, cheveux, short, chaussures) -> out/athlete.{json,bin} ; textures par tex.py"""
import sys,json,numpy as np,os
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]; import mhload
SRC='npm/makehuman-data/package'; PX=SRC+'/public/data/proxies/'; OUT='out'; os.makedirs(OUT,exist_ok=True)
M=mhload.load_model(SRC+'/public/data/models/human_full_size.json'); B=np.load('b/base.npz'); V=B['V']; W=B['W']; Vd=np.load('b/Vdm.npy')
names=[str(x) for x in B['names']]; H,T=B['H'],B['T']; ix={n:i for i,n in enumerate(names)}
def tris(faces):
    vi,ui=[],[]
    for v,m,u in faces:
        for q in ((0,1,2),(0,2,3))[:len(v)-2]: vi.append([v[i] for i in q]); ui.append([u[i] for i in q] if u else [0,0,0])
    return np.array(vi),np.array(ui)
def normals(P,F):
    N=np.zeros_like(P); f=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]])
    for k in range(3): np.add.at(N,F[:,k],f)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
def split(F,U,uvs,P,N,W):  # sommets dédoublés (position, uv)
    key=F.ravel().astype(np.int64)*10**7+U.ravel(); k,first,inv=np.unique(key,return_index=True,return_inverse=True)
    v=F.ravel()[first]; u=U.ravel()[first]; return P[v],N[v],uvs[u],W[v],inv.reshape(-1,3),v
parts={}
sel=lambda n:[f for f in M['faces'] if M['mats'][f[1]]==n]
def proxy(path):
    h=mhload.load_proxy(PX+path+'.json'); P=((h['w'][:,:,None]*Vd[h['ref']]).sum(1)+h['off']-[0,B['fl'],0])*.1
    F,U=tris(h['faces']); w=(np.clip(h['w'],0,None)[:,:,None]*W[h['ref']]).sum(1); w/=w.sum(1,keepdims=True)+1e-9; return h,P,F,U,w
# --- chaussures (la semelle descend sous le pied nu : le décalage est donné à l'appli)
h,P,F,U,w=proxy('clothes/shoes05/shoes05'); sole=-P[:,1].min(); P=P+normals(P,F)*.0025*np.clip((P[:,1]-.08)/.05,0,1)[:,None]; parts['shoes']=(P,F,U,h['uvs'],w); shoe=P
dele=json.load(open(PX+'clothes/shoes05/shoes05.json'))['metadata']['deleteVerts']
# --- short : enveloppe « tights » de MakeHuman, écartée du corps et lissée
F,U=tris(sel('helper-tights')); hip,knee=H[ix['thigh.L']],H[ix['shin.L']]; waist=hip[1]+.095; hem=hip[1]-.50*(hip[1]-knee[1])
c=V[F].mean(1); F=F[(c[:,1]<waist+.06)&(c[:,1]>hem-.06)&(np.abs(c[:,0])<.32)]
# coupe nette aux hauteurs de la ceinture et de l'ourlet : les triangles traversés sont recoupés
VS=[*V]; WS=[*W]
def coupe(F,y0,sg):
    cache={}; out=[]
    def mid(i,j):
        k=(min(i,j),max(i,j))
        if k not in cache:
            t=(y0-VS[k[0]][1])/(VS[k[1]][1]-VS[k[0]][1]); VS.append(VS[k[0]]*(1-t)+VS[k[1]]*t); WS.append(WS[k[0]]*(1-t)+WS[k[1]]*t); cache[k]=len(VS)-1
        return cache[k]
    for t in F:
        q=[]; 
        for i in range(3):
            a,b=t[i],t[(i+1)%3]; ia,ib=sg*(VS[a][1]-y0)>0,sg*(VS[b][1]-y0)>0
            if ia: q.append(a)
            if ia!=ib: q.append(mid(a,b))
        for i in range(1,len(q)-1): out.append((q[0],q[i],q[i+1]))
    return np.array(out),set(cache.values())
F,h1=coupe(F,waist,-1); F,h2=coupe(F,hem,1); h2=set(v for v in h2); P=np.array(VS); Wx=np.array(WS)
# deux subdivisions pour des plis et un bord doux
def subdiv(F,P,Wx,h1,h2):
    P=[*P];Wx=[*Wx];c={};o=[]
    def m(i,j):
        k=(min(i,j),max(i,j))
        if k not in c:
            P.append((P[i]+P[j])/2);Wx.append((Wx[i]+Wx[j])/2);c[k]=len(P)-1
            for h in(h1,h2):
                if i in h and j in h and abs(P[i][1]-P[j][1])<1e-9: h.add(c[k])
        return c[k]
    for a_,b_,d_ in F: x,y,z=m(a_,b_),m(b_,d_),m(d_,a_); o+=[(a_,x,z),(x,b_,y),(z,y,d_),(x,y,z)]
    return np.array(o),np.array(P),np.array(Wx)
F,P,Wx=subdiv(F,P,Wx,h1,h2)
# réunion des sommets doublés par les coupes
us=np.unique(F); E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); E=np.concatenate([E,E[:,::-1]]); E=np.unique(E,axis=0); deg=np.bincount(E[:,0],minlength=len(P)).clip(1)[:,None]; bdy=np.array(sorted(h1|h2)); bdy=bdy[np.isin(bdy,us)]
def lap(X,n,lam=.6):
    M_=np.zeros(len(X),bool); M_[us]=True
    for _ in range(n):
        A=np.zeros_like(X); np.add.at(A,E[:,0],X[E[:,1]]); X=X+lam*(A/deg-X)*M_[:,None]
        if X.shape[1]==3: X[bdy,1]=P[bdy,1]
    return X
P0=P.copy(); P=lap(P,14); N=normals(P,F); t=np.clip((waist-P[:,1])/(waist-hem),0,1)
P=P+N*(.006+.009*t[:,None]**1.2); P[bdy,1]=P0[bdy,1]
# rien du corps ne dépasse : on repousse le tissu au-delà de la peau
from scipy.spatial import cKDTree
bf,bu=tris(sel('body')); bN=normals(V,bf); bv=np.unique(bf); kt=cKDTree(V[bv]); W=W
for _ in range(3):
    d,j=kt.query(P[us]); q=bv[j]; s=((P[us]-V[q])*bN[q]).sum(1); P[us]+=bN[q]*np.clip(.007-s,0,.03)[:,None]; P=lap(P,1,.4)
W2=lap(Wx,8); suv=np.stack([np.arctan2(P[:,0],P[:,2])/(2*np.pi)+.5,(P[:,1]-hem)/(waist-hem)],1); parts['shorts']=(P,F,F.copy(),suv,W2)
# --- corps sans ce qui est caché
hide=np.zeros(len(V),bool); hide[np.array(dele,int)]=True if len(dele)==0 or max(dele)<len(V) else False
hide|=(V[:,1]<shoe[:,1].max()-.03)  # sous la chaussette
hide|=(V[:,1]<waist-.03)&(V[:,1]>hem+.05)&(np.abs(V[:,0])<.32)
bk=~hide[bf].all(1); vus=int(bk.sum()); o_=np.argsort(~bk,kind='stable'); parts['skin']=(V,bf[o_],bu[o_],M['uvs'],W)  # triangles cachés en fin de liste
# cheveux ras : quatre coques de peau du crâne, percées par le shader (le numéro de la coque s'ajoute à u)
hm=np.load('b/crane.npy')  # part de cheveux par sommet
kc=(hm[bf].max(1)>.05); bNn=normals(V,bf); Ps=[];Fs=[];Us=[];uv_=[];Ws=[]
for q in range(4):
    Ps.append(V+bNn*(.0012+.0014*q)*np.clip(hm*1.5,0,1)[:,None]); Fs.append(bf[kc]+q*len(V)); Us.append(bu[kc]+q*len(M['uvs'])); uv_.append(M['uvs']+[q,0]); Ws.append(W)
parts['hair']=(np.concatenate(Ps),np.concatenate(Fs),np.concatenate(Us),np.concatenate(uv_),np.concatenate(Ws))
for nm,pt in (('eyes','eyes/HighPolyEyes/HighPolyEyes'),('brows','eyebrows/eyebrow010/eyebrow010'),('lashes','eyelashes/eyelashes02/eyelashes02')):
    h,P,F,U,w=proxy(pt)
    if nm=='eyes': q=h['uvs'][U].mean(1); k=~((q[:,0]>.85)&(q[:,1]<.15)); F,U=F[k],U[k]  # sans la cornée transparente
    parts[nm]=(P,F,U,h['uvs'],w)
json_={'bones':[],'parts':{},'sole':float(sole),'vus':vus*3}; blob=b''
bi={n:i for i,n in enumerate(names)}
old=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../../3d/body.json')))
json_['bones']=[dict(n=b['n'],p=b['p'],h=[round(float(x),5) for x in H[i]],t=[round(float(x),5) for x in T[i]]) for i,b in enumerate(old['bones'])]
lm=dict(old['landmarks']); lm['eye']=[round(float(x),4) for x in B['eyeL']]; json_['landmarks']=lm; json_['zones']=old['zones']
for nm in ('skin','eyes','brows','lashes','hair','shorts','shoes'):
    P,F,U,uvs,w=parts[nm]; N=normals(P,F)
    if nm=='skin': N=normals(V,bf)
    p,n,u,ww,I,src=split(F,U,uvs,P,N,w)
    o=np.argsort(-ww,1)[:,:4]; q=np.take_along_axis(ww,o,1); q/=q.sum(1,keepdims=True); q=np.round(q*255).astype(int); q[:,0]+=255-q.sum(1)
    lo,hi=p.min(0),p.max(0)
    # tangentes
    e1,e2=p[I[:,1]]-p[I[:,0]],p[I[:,2]]-p[I[:,0]]; d1,d2=u[I[:,1]]-u[I[:,0]],u[I[:,2]]-u[I[:,0]]; r=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; r=np.where(abs(r)<1e-12,0,1/np.where(abs(r)<1e-12,1,r))[:,None]
    ta,bi_=np.zeros_like(p),np.zeros_like(p)
    for k in range(3): np.add.at(ta,I[:,k],(e1*d2[:,1:]-e2*d1[:,1:])*r); np.add.at(bi_,I[:,k],(e2*d1[:,:1]-e1*d2[:,:1])*r)
    ta-=n*(ta*n).sum(1,keepdims=True); ta/=np.linalg.norm(ta,axis=1,keepdims=True)+1e-12; tw=np.where((np.cross(n,ta)*bi_).sum(1)<0,-1,1)
    A=[('pos',np.round((p-lo)/(hi-lo)*65535).astype(np.uint16)),('nor',np.round(n*127).astype(np.int8)),('tan',np.round(np.column_stack([ta,tw])*127).astype(np.int8)),('uv',u.astype(np.float32)),('ji',o.astype(np.uint8)),('jw',q.astype(np.uint8)),('index',I.astype(np.uint16))]
    L={}
    for k,x in A: blob+=b'\0'*(-len(blob)%4); L[k]=[len(blob),x.size]; blob+=x.tobytes()
    json_['parts'][nm]=dict(n=len(p),bbox=[lo.tolist(),hi.tolist()],layout=L); print(nm,len(p),len(I))
    if nm=='skin': np.savez('b/skinmesh.npz',p=p,I=I,src=src)
open(OUT+'/athlete.bin','wb').write(blob); json.dump(json_,open(OUT+'/athlete.json','w'),separators=(',',':')); print('semelle',sole,len(blob))
