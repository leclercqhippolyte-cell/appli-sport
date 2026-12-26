import json,struct,numpy as np,re
def glb(path):
    d=open(path,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; J=json.loads(d[20:20+n]); B=d[20+n+8:]
    T={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; C={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
    def acc(i):
        a=J['accessors'][i]; v=J['bufferViews'][a['bufferView']]; t=T[a['componentType']]; c=C[a['type']]; off=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); sz=np.dtype(t).itemsize*c
        if st and st!=sz:
            r=np.stack([np.frombuffer(B,t,c,off+k*st) for k in range(a['count'])]) if a['count']<1 else np.lib.stride_tricks.as_strided(np.frombuffer(B,np.uint8,(a['count']-1)*st+sz,off),(a['count'],sz),(st,1)).copy().view(t)
            r=r.reshape(a['count'],c)
        else: r=np.frombuffer(B,t,a['count']*c,off).reshape(a['count'],c)
        return r
    return J,acc
