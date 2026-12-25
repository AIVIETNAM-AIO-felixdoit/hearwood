import warnings;warnings.filterwarnings('ignore')
import glob,json,numpy as np
from sklearn.linear_model import LogisticRegression
R={f.split('mix_')[1][:-4]:np.load(f) for f in sorted(glob.glob('emb/mix_*.npz'))}
amz={g:np.load(f'emb/{g}.npz')['E'][::3] for g in('PER_004','PER_012','PER_014')}
amt=np.concatenate([np.load(f'emb/{g}.npz')['E'] for g in('PER_005','PER_009','PER_019')])
def fit(rs,c):
    X=np.concatenate([R[r]['E'] for r in rs]+list(amz.values()));y=np.concatenate([R[r]['L'] for r in rs]+[np.zeros(sum(map(len,amz.values())))])
    mu,sd=X.mean(0),X.std(0)+1e-6;m=LogisticRegression(C=c,max_iter=2000).fit((X-mu)/sd,y);return mu,sd,m.coef_[0],m.intercept_[0]
P=lambda m,X:1/(1+np.exp(-((X-m[0])/m[1]@m[2]+m[3])))
for c in(3e-5,3e-4,3e-3):
    p=[];y=[];mx=[];fa=[]
    for r in R:
        m=fit([k for k in R if k!=r],c);q=P(m,R[r]['E']);p.append(q);y.append(R[r]['L']);mx.append(R[r]['M']);fa.append((P(m,amt)>=.5).mean())
        if c==3e-4:print('  ',r,'recall',(q[R[r]['L']==1]>=.5).mean().round(2),'false',(q[R[r]['L']==0]>=.5).mean().round(3))
    p,y,mx=map(np.concatenate,(p,y,mx))
    for t in(.3,.5,.7):
        print(c,'thr',t,*[f"{n}: recall {(p[(mx==k)&(y==1)]>=t).mean():.2f} false {(p[(mx==k)&(y==0)]>=t).mean():.3f}" for k,n in((0,'raw'),(1,'mixed'))],'pure amazon false',round(float(np.mean(fa)),4))
