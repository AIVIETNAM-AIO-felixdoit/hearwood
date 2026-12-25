# usage: sawmix.py recording ; embeds raw clips and the same clips mixed over Amazon dawn
import sys,re,os,zlib,numpy as np,soundfile as sf,onnxruntime as ort
from scipy.signal import resample_poly
r=sys.argv[1];rng=np.random.default_rng(zlib.crc32(r.encode()))
x,sr=sf.read(f'data/chainsaw/{r}.wav',dtype='float32');D=len(x)/sr
t=open(f'data/chainsaw/{r}.TextGrid','rb').read();t=t.decode('utf-16') if t[:2] in(b'\xff\xfe',b'\xfe\xff') else t.decode('utf-8','replace')
I=[(float(a),float(b)) for a,b,l in re.findall(r'xmin = ([\d.]+)\s+xmax = ([\d.]+)\s+text = "(.*?)"',t) if 'aw' in l.lower() and float(b)<=D]
def ov(s,m=0):return sum(max(0,min(s+5+m,b)-max(s-m,a)) for a,b in I)
pos=[]
for k in range(4000):
    a,b=I[rng.integers(len(I))];s=rng.uniform(a-3,b-1)
    if 0<=s<D-5 and ov(s)>=1:pos.append(s)
    if len(pos)==60:break
neg=[s for s in rng.uniform(0,D-5,3000) if ov(s,2)==0][:120]
bgs=['data/amazon/'+f for f in sorted(os.listdir('data/amazon')) if f.startswith(('PER_004','PER_012','PER_014'))]
def bg():
    f=bgs[rng.integers(len(bgs))];n=sf.info(f);s=rng.integers(0,n.frames-5*n.samplerate)
    y,_=sf.read(f,start=s,frames=5*n.samplerate,dtype='float32',always_2d=True)
    y=y.mean(1);return y if n.samplerate==32000 else resample_poly(y,32000,n.samplerate)[:160000]
C,L,M=[],[],[]
for lab,S in((1,pos),(0,neg)):
    for s in S:
        c=resample_poly(x[int(s*sr):int(s*sr)+5*sr],4,1).astype('float32')
        C.append(c);L.append(lab);M.append(0)
        g=bg();snr=rng.uniform(-3,15)
        e=lambda v:np.sqrt((v**2).mean())+1e-9
        C.append((g*rng.uniform(.5,1.5)+c*e(g)/e(c)*10**(snr/20)).astype('float32'));L.append(lab);M.append(1)
o=ort.SessionOptions();o.intra_op_num_threads=2
s=ort.InferenceSession('dl/amazonia.onnx',o,providers=['CPUExecutionProvider'])
E=np.concatenate([s.run(['embedding'],{'inputs':np.stack(C[i:i+8])})[0] for i in range(0,len(C),8)])
np.savez(f'emb/mix_{r}.npz',E=E,L=L,M=M);print(r,len(pos),len(neg),flush=True)
