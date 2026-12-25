# usage: embed.py out.npz file [hop] ; 5 s windows at 32 kHz
import sys,numpy as np,soundfile as sf,onnxruntime as ort
from scipy.signal import resample_poly
from math import gcd
out,f=sys.argv[1:3];hop=float(sys.argv[3]) if len(sys.argv)>3 else 5
x,sr=sf.read(f,dtype='float32',always_2d=True);x=x.mean(1)
if sr!=32000:
    g=gcd(sr,32000);x=resample_poly(x,32000//g,sr//g).astype('float32')
o=ort.SessionOptions();o.intra_op_num_threads=2
s=ort.InferenceSession('dl/amazonia.onnx',o,providers=['CPUExecutionProvider'])
T=np.arange(0,len(x)/32000-5+1e-6,hop);E=[];Y=[]
for i in range(0,len(T),8):
    b=np.stack([x[int(t*32000):int(t*32000)+160000] for t in T[i:i+8]])
    e,y=s.run(['embedding','label'],{'inputs':b});E.append(e);Y.append(y)
np.savez(out,T=T,E=np.concatenate(E).astype('float32'),Y=np.concatenate(Y).astype('float16'));print(out,len(T))
