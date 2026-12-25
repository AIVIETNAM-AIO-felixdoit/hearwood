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
mu,sd,w,b=fit([k for k in R if k!='RP6_9h30_to_9h40'],3e-4)  # the demo clip comes from RP6_9h30, so it stays unheard
json.dump(dict(w=[round(float(v),6) for v in w],b=round(float(b),5),mean=[round(float(v),6) for v in mu],scale=[round(float(v),6) for v in sd]),open('../../src/data/saw-head.json','w'),separators=(',',':'));print('head saved')
