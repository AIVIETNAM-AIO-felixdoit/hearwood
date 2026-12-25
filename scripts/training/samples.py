import re,numpy as np,soundfile as sf,subprocess
from scipy.signal import resample_poly,butter,sosfilt
R=32000;D=180
f='data/amazon/PER_005_S06_20190116_100007Z.flac';i=sf.info(f);print(i.samplerate,i.duration)
x,sr=sf.read(f,start=2580*i.samplerate,frames=D*i.samplerate,dtype='float32',always_2d=True);x=x.mean(1)
if sr!=R:x=resample_poly(x,R,sr)
x=sosfilt(butter(2,90,'hp',fs=R,output='sos'),x);x=x/np.percentile(abs(x),99.95)*.75
fade=lambda y:y*np.minimum(1,np.minimum(np.arange(len(y))/R/.8,(len(y)-np.arange(len(y)))/R/2))
def save(n,y):
    sf.write(f'data/{n}.wav',fade(np.tanh(y)),R);subprocess.run(['ffmpeg','-y','-loglevel','error','-i',f'data/{n}.wav','-c:a','libmp3lame','-b:a','128k','-map_metadata','-1',f'../../public/samples/{n}.mp3'],check=True)
save('dawn',x)
# densest minute of sawing across the recordings
best=(0,)
for r in 'RP10_1h0_to1h35 RP11_5h50_to_6h20 RP14_10h5m_to_10h30m RP15_1h10_till_1h25 RP3_0h30_to1h20 RP6_9h30_to_9h40 SW2_20181115_7h45_8h20'.split():
    t=open(f'data/chainsaw/{r}.TextGrid','rb').read();t=t.decode('utf-16') if t[:2] in(b'\xff\xfe',b'\xfe\xff') else t.decode('utf-8','replace')
    dur=sf.info(f'data/chainsaw/{r}.wav').duration
    I=[(float(a),float(b)) for a,b,l in re.findall(r'xmin = ([\d.]+)\s+xmax = ([\d.]+)\s+text = "(.*?)"',t) if 'aw' in l.lower()]
    for s in np.arange(0,dur-70,5):
        v=sum(max(0,min(s+70,b)-max(s,a)) for a,b in I)
        if v>best[0]:best=(v,r,float(s))
print('saw clip',best)
_,r,s=best;y,q=sf.read(f'data/chainsaw/{r}.wav',start=int(s*8000),frames=70*8000,dtype='float32');y=resample_poly(y,4,1)
y=sosfilt(butter(2,110,'hp',fs=R,output='sos'),y);y=y/np.percentile(abs(y),99.9)*.7
t=np.arange(D*R)/R
g=np.interp(t,[0,100,122,D],[1,1,.05,.035])
z=x[:D*R]*g;a=92*R;e=np.interp(np.arange(len(y))/R,[0,5,62,70],[0,1,1,0]);z[a:a+len(y)]+=y*e
save('saw',z)
