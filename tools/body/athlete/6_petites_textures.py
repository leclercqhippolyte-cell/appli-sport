"""Petites textures : yeux, sourcils, cils, cheveux, chaussures (sans logo)."""
import numpy as np,warnings; warnings.simplefilter('ignore')
from PIL import Image,ImageFilter
T='npm/ara3d-data/package/assets/textures/'; O='out/'
Image.blend(Image.open(T+'eyes_brown.png').convert('RGB'),Image.open(T+'eyes_darkbrown.png').convert('RGB'),.65).resize((256,256),Image.LANCZOS).save(O+'yeux.webp',quality=88)
def alpha(src,dst,size,col,g=1.):
    im=Image.open(T+src).convert('RGBA').resize((size,size),Image.LANCZOS); a=np.asarray(im).astype(np.float32); m=a[...,3:]/255; l=a[...,:3].mean(-1,keepdims=True)
    k=np.median(l[m[...,0]>.6]); c=np.array(col)*(.35+.65*np.clip(l/k,0,2.4)); a[...,:3]=np.clip(c,0,255); a[...,3:]=np.clip(m**g*255,0,255); Image.fromarray(np.uint8(a)).save(O+dst,quality=84,exact=True)
alpha('eyebrows_eyebrow010.png','sourcils.webp',256,[46,33,24]); alpha('eyelashes_eyelashes02.png','cils.webp',256,[22,16,13])
# chaussures : gris anthracite uni (dessins et logo de la photo effacés par un fort lissage), semelle claire
a=np.asarray(Image.open(T+'outfit_shoes05.jpg').convert('L').resize((512,512),Image.LANCZOS)).astype(np.float32)
import scipy.ndimage as nd
lo=nd.gaussian_filter(a,9); d=np.clip(a-lo,-22,22); y=np.arange(512)[:,None]/512
v=58+d*.55+ (lo-120)*.05; rgb=np.stack([v*1.0,v*1.02,v*1.08],-1)
Image.fromarray(np.uint8(np.clip(rgb,0,255))).save(O+'chaussures.webp',quality=85)
