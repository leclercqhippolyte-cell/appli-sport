"""Textures 2048 : peau, écorché (fibres), normales (peau / muscles), zones."""
import sys,re,numpy as np
import os; sys.path[:0]=[os.path.dirname(os.path.abspath(__file__)),os.path.dirname(os.path.dirname(os.path.abspath(__file__)))]
import zones as ZM
from PIL import Image,ImageFilter
from scipy import ndimage as nd
import json,time
t0=time.time()
TS=2048; r=np.load('b/ray2048.npz'); B=np.load('b/base.npz'); W=B['W']; names=[str(x) for x in B['names']]; H=B['H']; ix={n:i for i,n in enumerate(names)}
PX,TI,BA,mid,dep,hn,hp,R0,O,ON=[r[k] for k in('PX','TI','BA','mid','dep','hn','hp','R0','O','ON')]; tri=r['tri']; tuv=r['tuv']; mn=[str(x) for x in r['names']]
fit=np.load('b/fit.npz')['X']; V=B['V']; n=len(PX); BA=BA.astype(np.float32)
def nor(X):
    N=np.zeros_like(X); f=np.cross(X[tri[:,1]]-X[tri[:,0]],X[tri[:,2]]-X[tri[:,0]])
    for k in range(3): np.add.at(N,tri[:,k],f)
    return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
bl=lambda A:np.einsum('ijk,ij->ik',A[tri[TI]],BA)
unit=lambda a:a/(np.linalg.norm(a,axis=1,keepdims=True)+1e-9)
N0=unit(bl(nor(V)))
# ---- zones du corps (contours existants), pour ce que l'atlas n'a pas : grand dorsal, grand droit
G=dict(torso=lambda b:b=='pelvis' or b.startswith('spine'),clav=lambda b:b.startswith(('clavicle.','shoulder.')),uarm=lambda b:b.startswith('upperarm.'),farm=lambda b:b.startswith('forearm'),hand=lambda b:b.startswith(('hand.','finger')),thigh=lambda b:b.startswith('thigh.'),shin=lambda b:b.startswith('shin.'),foot=lambda b:b.startswith(('foot.','toes.')),head=lambda b:b.startswith(('neck','head')))
GW={k:bl(W[:,[i for i,x in enumerate(names) if f(x)]].sum(1,keepdims=True))[:,0] for k,f in G.items()}
ZL=dict(shoulder=H[ix['upperarm.L']],elbow=H[ix['forearm.L']],wrist=H[ix['hand.L']],hip=H[ix['thigh.L']],knee=H[ix['shin.L']],ankle=H[ix['foot.L']])
Z0=ZM.zones(R0,N0,GW,ZL); ZI=ZM.ZI; print('zones',time.time()-t0)
# ---- muscle de chaque texel -> zone de l'appli
RUL=[('Clavicular part of .* pect','pec-haut'),('Abdominal part of .* pect','pec-bas'),('Sternocostal','pec-mil'),('Clavicular part of .* delt','delt-ant'),('Acromial','delt-lat'),('Spinal part','delt-post'),
('biceps brachii|brachialis|coracobr','biceps'),('Lateral head of .* triceps|Medial head of .* triceps|anconeus','tri-lat'),('Long head of .* triceps','tri-long'),('Descending part|Transverse part of .* trap','traps'),('Ascending part|rhomboid|infraspinatus|teres minor|supraspin','dos-ep'),('teres major','dos-larg'),
('rectus femoris|vastus','quads'),('biceps femoris|semimem|semitend','ischios'),('gluteus maximus','fess'),('gluteus medius|tensor fasciae','fess-moy'),('adductor (long|mag|brev|min)|gracilis|pectineus','adduct'),('gastrocnemius|soleus|plantaris','mollets'),('external oblique','oblic'),
('brachioradialis|carpi|digitorum superf|palmaris|pronator teres|extensor digitorum|digiti minimi|pollicis longus|flexor digitorum prof','avbras')]
mz=np.zeros(len(mn)+1,int)
for i,x in enumerate(mn):
    if 'longus of' in x and 0: continue
    for p,z in RUL:
        if re.search(p,x) and not (z=='avbras' and re.search('hallucis',x)): mz[i]=ZI[z]; break
Z=mz[mid]; shin=GW['shin']+GW['foot']>.5; Z[shin&(Z==ZI['avbras'])]=0
bone=(mid<0)
torso=(GW['torso']+GW['clav']+GW['uarm']*.5)>.5
SY=dict(lat=len(mn)+0,abd=len(mn)+1,fas=len(mn)+2)
z0=lambda *k:np.isin(Z0,[ZI[q] for q in k])
keepb=np.isin(Z,[ZI['traps'],ZI['dos-ep'],ZI['delt-post'],ZI['delt-lat'],ZI['fess'],ZI['fess-moy'],ZI['tri-long'],ZI['tri-lat']])
lat=z0('dos-larg')&~keepb; mid=mid.copy(); mid[lat]=SY['lat']; Z[lat]=ZI['dos-larg']
ab=z0('abdo-haut','abdo-bas')&~np.isin(Z,[ZI['pec-mil'],ZI['pec-bas']]); mid[ab]=SY['abd']; Z[ab]=Z0[ab]
pc=z0('pec-mil','pec-bas','pec-haut')&~np.isin(Z,[1,2,3,8,9,11]); st=[next(i for i,x in enumerate(mn) if re.search('Sternocostal part of '+s,x)) for s in('left','right')]
mid[pc]=np.where(R0[pc,0]>0,st[0],st[1]); Z[pc]=ZI['pec-mil']
lowp=(Z==ZI['pec-mil'])&z0('pec-bas'); Z[lowp]=ZI['pec-bas']
back=(R0[:,2]<ZL['hip'][2]+.02)&torso&(R0[:,1]>.97)&(R0[:,1]<1.36)
haut=back&(R0[:,1]>1.17)&~np.isin(Z,[ZI[q] for q in('dos-larg','dos-ep','traps','delt-post','delt-lat','oblic','tri-long')]); mid[haut]=SY['lat']; Z[haut]=ZI['dos-larg']
fas=back&(R0[:,1]<=1.17)&~np.isin(Z,[ZI[q] for q in('dos-larg','dos-ep','traps','fess','fess-moy','delt-post','oblic')]); mid[fas]=SY['fas']; Z[fas]=ZI['lomb']*(np.abs(R0[fas,0])<.062)
hidden=(GW['head']>.55)&(R0[:,1]>1.56+.0); 
# image des muscles, nettoyée (filtre majoritaire) puis étendue hors des îlots
IM=np.full((TS,TS),-2,int); IM[PX[:,1],PX[:,0]]=mid; IZ=np.zeros((TS,TS),int); IZ[PX[:,1],PX[:,0]]=Z; cov=IM>-2
def maj(I,cov,s=2.2):
    best=np.zeros(I.shape,np.float32); out=I.copy()
    for k in np.unique(I[cov]):
        m=(I==k)&cov; o=nd.find_objects(m.astype(int))[0]; o=tuple(slice(max(0,q.start-9),q.stop+9) for q in o)
        g=nd.gaussian_filter(m[o].astype(np.float32),s,truncate=2.5); b=g>best[o]; best[o][b]=g[b]; out[o][b]=k
    out[~cov]=-2; return out
IM=maj(IM,cov); IZ=maj(IZ,cov); mid=IM[PX[:,1],PX[:,0]]; Z=IZ[PX[:,1],PX[:,0]]; print('ids',time.time()-t0)
# ---- direction des fibres (dans la pose de repos du corps)
side=np.where(R0[:,0]>0,1.,-1.)[:,None]; mir=lambda p:np.asarray(p)[None]*np.concatenate([side,np.ones((n,2))],1)
sh,el,hi,kn=ZL['shoulder'],ZL['elbow'],ZL['hip'],ZL['knee']; hum=el-sh; fem=kn-hi
Dr=np.zeros((n,3)); tend=np.zeros(n)
def toward(m,p): Dr[m]=(mir(p)-R0)[m]
lab=lambda p:np.isin(mid,[i for i,x in enumerate(mn) if re.search(p,x)])
for k in np.unique(mid[mid>=0]):
    m=mid==k
    if m.sum()<30: continue
    q=R0[m]; c=q.mean(0); a=np.linalg.svd((q[::max(1,len(q)//2000)]-c),full_matrices=False)[2][0]; Dr[m]=a
    s=(q-c)@a; lo,hi_=np.percentile(s,[1,99]); u=(s-lo)/(hi_-lo+1e-9); 
    if k<len(mn) and re.search('biceps|triceps|gastroc|soleus|rectus femoris|vastus|semi|gracilis|sartorius|tibialis|digitorum|carpi|brachiorad|palmaris|hallucis|fibularis|pronator',mn[k]):
        tend[m]=np.clip((np.abs(u-.5)-.36)/.14,0,1)
toward(lab('pectoralis major'),sh+.17*hum+[0,0,.02]); toward(lab('deltoid'),sh+.52*hum); toward(lab('trapezius'),[.165,1.47,-.03]); toward(mid==SY['lat'],[.20,1.40,.01]); toward(lab('gluteus maximus'),hi+.28*fem+[.06,0,-.04]); toward(lab('gluteus medius|gluteus minimus|tensor fasc'),hi+[.05,-.02,0]); toward(lab('infraspin|teres'),sh+[0,.01,-.02])
m=lab('external oblique'); Dr[m]=np.concatenate([-side*.8,np.full((n,1),-.75),np.zeros((n,1))],1)[m]; m=lab('serratus anterior'); Dr[m]=np.concatenate([side*.3,np.full((n,1),.5),np.full((n,1),-.9)],1)[m]
Dr[mid==SY['abd']]=[0,1,0]; Dr[mid==SY['fas']]=np.concatenate([side*.7,np.full((n,1),.7),np.zeros((n,1))],1)[mid==SY['fas']]
Dr-=N0*(Dr*N0).sum(1,keepdims=True); Dr=unit(Dr)
# ---- stries : bruit 3D moyenné le long de la fibre
rng=np.random.RandomState(1); TB=rng.rand(64,64,64).astype(np.float32)
def noise(P,f):
    q=P*f; i=np.floor(q).astype(int); t=(q-i).astype(np.float32); t=t*t*(3-2*t); i&=63; j=(i+1)&63
    g=lambda a,b,c:TB[a,b,c]
    x0=g(i[:,0],i[:,1],i[:,2])*(1-t[:,0])+g(j[:,0],i[:,1],i[:,2])*t[:,0]; x1=g(i[:,0],j[:,1],i[:,2])*(1-t[:,0])+g(j[:,0],j[:,1],i[:,2])*t[:,0]
    x2=g(i[:,0],i[:,1],j[:,2])*(1-t[:,0])+g(j[:,0],i[:,1],j[:,2])*t[:,0]; x3=g(i[:,0],j[:,1],j[:,2])*(1-t[:,0])+g(j[:,0],j[:,1],j[:,2])*t[:,0]
    return (x0*(1-t[:,1])+x1*t[:,1])*(1-t[:,2])+(x2*(1-t[:,1])+x3*t[:,1])*t[:,2]
act=np.flatnonzero((mid>=0)&~hidden)
def lic(f,L,k):
    s=np.zeros(len(act),np.float32)
    for t in np.linspace(-L,L,k): s+=noise(R0[act]+Dr[act]*t,f)
    s/=k; s-=s.mean(); s/=s.std(); o=np.zeros(n,np.float32); o[act]=s; return o
f1=lic(330.,.022,15); f2=lic(140.,.04,13); fib=np.clip(.6*f1+.55*f2,-2.2,2.2); print('fibres',time.time()-t0)
# ---- images : distance au bord du muscle, relief
tomap=lambda v,fill=0:(lambda A:(A.__setitem__((PX[:,1],PX[:,0]),v),A)[1])(np.full((TS,TS)+np.shape(v)[1:],fill,np.float32))
edge=np.zeros((TS,TS),bool)
for d in((0,1),(1,0)):
    a=IM; b=np.roll(IM,-1,d[0]); e=(a!=b)&cov&np.roll(cov,-1,d[0]); edge|=e
dist=nd.distance_transform_edt(~edge).astype(np.float32)
_,(iy,ix_)=nd.distance_transform_edt(~cov,return_indices=True); ext=lambda A:A[iy,ix_]   # marge autour des îlots
# normales de l'atlas, dans le repère tangent (tangente u, bitangente v) de la surface recalée
def tb(X):
    e1,e2=X[tri[:,1]]-X[tri[:,0]],X[tri[:,2]]-X[tri[:,0]]; d1,d2=tuv[:,1]-tuv[:,0],tuv[:,2]-tuv[:,0]; q=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; q=np.where(abs(q)<1e-12,0,1/np.where(abs(q)<1e-12,1,q))[:,None]
    T=(e1*d2[:,1:]-e2*d1[:,1:])*q; Bi=(e2*d1[:,:1]-e1*d2[:,:1])*q; a=[np.zeros_like(X),np.zeros_like(X)]
    for k in range(3): np.add.at(a[0],tri[:,k],T); np.add.at(a[1],tri[:,k],Bi)
    return a
def frame(X,N):
    T,Bi=tb(X); T,Bi=bl(T),bl(Bi); T=unit(T-N*(T*N).sum(1,keepdims=True)); s=np.sign((np.cross(N,T)*Bi).sum(1,keepdims=True)); return T,np.cross(N,T)*s
Ta,Ba=frame(fit,ON); real=(mid>=0)&(mid<len(mn))&(np.linalg.norm(hn,axis=1)>.5)&(np.abs(dep)<.045)
hu=unit(hn); tn=np.zeros((n,2),np.float32); d=(hu*ON).sum(1); g=real&(d>.25); tn[g,0]=((hu*Ta).sum(1)/d)[g]; tn[g,1]=((hu*Ba).sum(1)/d)[g]
tn*=np.minimum(1,1.1/(np.linalg.norm(tn,axis=1,keepdims=True)+1e-9))
sm=lambda A,s:nd.gaussian_filter(A,s)/(nd.gaussian_filter(cov.astype(np.float32),s)+1e-6)
rel=np.stack([sm(tomap(tn[:,k]),2.0) for k in(0,1)],-1); low=np.stack([sm(rel[...,k]*cov,60) for k in(0,1)],-1); rel=(rel-low)*cov[...,None]
# hauteur : bombé de chaque muscle, sillons, tablettes, fibres (en « pixels » de pente)
h=7.0*(1-np.exp(-dist/9.0)); hm=tomap(fib)*.55
yy=tomap(R0[:,1]); abd=(IM==SY['abd']); 
tabl=np.ones((TS,TS),np.float32)
xx=tomap(R0[:,0]); 
for y0 in(1.118,1.183,1.247): tabl=np.where(abd,np.minimum(tabl,1-.85*np.exp(-((yy-y0-.004*np.sign(xx)-.007*np.sin(np.abs(xx)*48+y0*30))/(.0045+.03*np.abs(xx)))**2)),tabl)
h=h+5*(tabl-1); h=nd.gaussian_filter(np.where(cov,h,ext(h)),1.0)
def grad(A): return np.stack([-nd.sobel(A,1)/8,nd.sobel(A,0)/8],-1)   # u vers la droite, v vers le haut
Fm=np.where(cov,hm,ext(hm))
nM=rel*.85+grad(h)*.55+grad(Fm)*.5
# peau : relief des muscles adouci + grain
hs=nd.gaussian_filter(np.where(cov,h,ext(h)),7); relS=np.stack([nd.gaussian_filter(rel[...,k],6) for k in(0,1)],-1)
por=nd.gaussian_filter(rng.randn(TS,TS).astype(np.float32),1.1); por/=por.std(); por2=nd.gaussian_filter(rng.randn(TS,TS).astype(np.float32),3); por2/=por2.std()
inh=tomap((GW['head']>.4).astype(np.float32)); hand=tomap(((GW['hand']+GW['foot'])>.5).astype(np.float32)); body=1-np.clip(nd.gaussian_filter(np.maximum(inh,hand),6),0,1)
nS=(relS*.62+grad(hs)*1.0)*body[...,None]+grad(por*.07+por2*.05)
def save(nm,xy,q=88):
    z=1/np.sqrt(1+(xy**2).sum(-1)); v=np.stack([xy[...,0]*z,xy[...,1]*z,z],-1); v=np.where(cov[...,None],v,v[iy,ix_]); Image.fromarray(np.uint8(np.clip(v*127.5+127.5,0,255))).save(nm,quality=q,method=4)
save('out/peau-n.webp',nS,84); save('out/muscles-n.webp',nM,84); print('normales',time.time()-t0)
# ---- couleurs
tdn=tomap(np.where(hidden|(GW['hand']+GW['foot']>.5),1,tend)); tdn=nd.gaussian_filter(tdn,3)
var=np.zeros(len(mn)+3); var[:]=np.random.RandomState(5).rand(len(var))*2-1
C=np.zeros((TS,TS,3),np.float32); base=np.array([150,50,42.]); f=np.clip(tomap(fib),-2,2)[...,None]; vv=np.where(IM>=0,var[np.clip(IM,0,len(var)-1)],0)[...,None]
red=base*(1+.07*vv)+f*np.array([19,13,12.])+np.array([12,-2,-2])*(tabl[...,None]-1)
tdc=np.array([222,205,184.])+f*7; gap=(IM==-1); 
w=np.clip(tdn[...,None],0,1); w=np.where(gap[...,None]|(IM==SY['fas'])[...,None],1,w); ab_=(1-tabl)[...,None]*.75; w=np.maximum(w,ab_); w=nd.gaussian_filter(w[...,0],1.5)[...,None]
C=red*(1-w)+tdc*w; C*=(1-.62*np.exp(-dist/2.6)*(1-w[...,0]*.6))[...,None]
T='npm/ara3d-data/package/assets/textures/'
sk=np.asarray(Image.open(T+'skin_young_caucasian_male.jpg').convert('RGB')).astype(np.float32); s2=np.asarray(Image.open(T+'skin_middleage_caucasian_male.jpg').convert('RGB')).astype(np.float32); S=.45*sk+.55*s2
# détail accentué, sillons un peu plus chauds, barbe de quelques jours
bl_=np.stack([nd.gaussian_filter(S[...,k],14) for k in range(3)],-1); S=bl_+(S-bl_)*1.35
lf=np.stack([nd.gaussian_filter(np.where(cov,S[...,k],0),45)/(nd.gaussian_filter(cov.astype(np.float32),45)+1e-3) for k in range(3)],-1); mo=S[cov&(inh<.5)].mean(0); S=S-(lf-mo)*(.72*body)[...,None]
S*=np.array([.86,.835,.82]); cav=np.clip(1-hs/6.5,0,1)*body; S*=1-cav[...,None]*np.array([.10,.17,.19])
ex=B['eyeL']; hd=GW['head']>.5; x,y,z=R0.T; ey=ex[1]
beard=np.zeros(n); jaw=hd&(z>.035)&(N0[:,2]>-.35); 
yb=ey-.055; beard=np.clip((yb-y)/.025,0,1)*np.clip((y-(ey-.128)+.35*(z-B['eyeL'][2]+.02).clip(-.09,0))/.022,0,1)*np.clip((z-.045)/.02,0,1)*hd
cheek=np.clip((y-(ey-.085))/.02,0,1)*np.clip((.052-np.abs(x))/.015,0,1)*np.clip((np.abs(x)-.0)/.001,0,1); must=np.exp(-((y-(ey-.071))/.007)**2)*(np.abs(x)<.03)
beard=np.clip(beard*(1-.8*cheek)+.8*must*jaw,0,1); lips=(S[PX[:,1],PX[:,0]]@[1,-1,0]>62)&hd; 
hy=ey+.055-.9*np.clip(np.abs(x)-.035,0,1)**1.05+.0*z   # ligne des cheveux : front, tempes, tour d'oreille, nuque
arr=B['eyeL'][2]-z   # recul par rapport à l'œil
haut=y-(ey+.062-.35*np.clip(np.abs(x)-.03,0,.04)); cote=np.minimum(arr-.052,y-(ey-.012-.55*np.clip(arr-.095,0,.10)))
crane=np.where(arr>.052,np.maximum(haut,np.minimum(cote,.02)),haut)*hd; 
Vh=V[W[:,ix['head']]>.9]; oe=Vh[np.argsort(-Vh[:,0])[:25]].mean(0); print('oreille',oe-B['eyeL'])
de=np.sqrt(((z-oe[2]-.002)/.021)**2+((y-oe[1]+.006)/.038)**2); crane=np.where(np.abs(x)>.05,np.minimum(crane,(de-1)*.02),crane)
fav=(arr<oe[2]*-1+B['eyeL'][2]+.0)&(y<oe[1]+.012); crane=np.where(fav,np.minimum(crane,.012-np.abs(z-(oe[2]+.030))),crane); crane=np.where((y<oe[1]-.022)&(z>oe[2]-.012),-.01,crane)
crane=np.clip((crane+.0015)/.007,0,1)*(GW['head']>.5); hairm=nd.gaussian_filter(tomap(crane),2.0)
S=S*(1-hairm[...,None]*.62*np.array([.95,1.,1.05]))
cv=np.zeros(len(V)); cn=np.zeros(len(V)); 
for q in range(3): np.add.at(cv,tri[TI,q],crane*BA[:,q]); np.add.at(cn,tri[TI,q],BA[:,q])
np.save('b/crane.npy',cv/(cn+1e-9))
bm=nd.gaussian_filter(tomap(beard),5); lm_=nd.gaussian_filter(tomap(lips.astype(np.float32)),2); bm=bm*(1-np.clip(lm_*1.6,0,1)); stub=np.clip(.55+.45*nd.gaussian_filter(rng.randn(TS,TS),.8)*2.2,0,1)
S=S*(1-bm[...,None]*(.22+.26*stub[...,None])*np.array([.8,.85,.8]))
S=np.where(cov[...,None],S,S[iy,ix_]); Image.fromarray(np.uint8(np.clip(S,0,255))).save('out/peau.webp',quality=86,method=4)
# la tête, les mains et les pieds gardent leur peau en vue « muscles »
keepskin=nd.gaussian_filter(np.clip(inh*(tomap(R0[:,1])>1.555)+hand,0,1),7)[...,None]; C=C*(1-keepskin)+S*np.array([.92,.9,.9])*keepskin
C=np.where(cov[...,None],C,C[iy,ix_]); Image.fromarray(np.uint8(np.clip(C,0,255))).save('out/muscles.webp',quality=86,method=4)
ZZ=np.zeros((TS,TS,3),np.uint8); IZ[(tdn>.6)&False]=0; zz=ext(IZ); ZZ[...,0]=zz*10; ZZ[...,1]=np.uint8(255*keepskin[...,0]); ZZ[...,2]=np.uint8(255*np.clip(hairm,0,1)); Image.fromarray(ZZ[::2,::2]).save('out/zones.png',optimize=True)
Image.fromarray(np.uint8(np.clip(C,0,255))).save('b/C.png'); Image.fromarray(np.uint8(np.clip(S,0,255))).save('b/S.png')
for a,b in(('peau-n','Sn'),('muscles-n','Cn')): Image.open(f'out/{a}.webp').save(f'b/{b}.png')
import os; print({f:os.path.getsize('out/'+f)//1024 for f in os.listdir('out')},time.time()-t0)
