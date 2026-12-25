import csv,json,collections,numpy as np
from sklearn.linear_model import LogisticRegression
L=[l.strip() for l in open('dl/amz_labels.txt',encoding='utf-8')];ix={n:i for i,n in enumerate(L)};an=np.array([' ' in l for l in L])
sp={r['Species eBird Code']:r['Scientific Name'] for r in csv.DictReader(open('data/amazon/species.csv',encoding='utf-8'))}
A=collections.defaultdict(list)
for r in csv.DictReader(open('data/amazon/annotations.csv',encoding='utf-8')):
    n=sp.get(r['Species eBird Code'])
    if n in ix:A[r['Filename'][:7]].append((float(r['Start Time (s)']),float(r['End Time (s)']),ix[n]))
def load(f):
    z=np.load(f'emb/{f}.npz');Y=z['Y'].astype('float32');T=z['T'];G=np.zeros(Y.shape,bool)
    for a,b,i in A[f]:
        o=np.minimum(T+5,b)-np.maximum(T,a);G[o>=min(.3,(b-a)*.5),i]=1
    return Y,G
cal=[load(f) for f in('PER_004','PER_012','PER_014')];test=[load(f) for f in('PER_005','PER_009','PER_019')]
def cat(D):return np.concatenate([d[0] for d in D])[:,an],np.concatenate([d[1] for d in D])[:,an]
Yc,Gc=cat(cal);Yt,Gt=cat(test);print('logits pct',np.percentile(Yc,[1,50,99,99.9,99.99]).round(1),'windows',len(Yc),len(Yt),'marks',Gc.sum(),Gt.sum())
def cand(Y,G,k=12):
    i=np.argpartition(-Y,k,1)[:,:k];r=np.arange(len(Y))[:,None];return Y[r,i].ravel(),G[r,i].ravel()
s,g=cand(Yc,Gc);m=LogisticRegression(C=1e3).fit(s[:,None],g);a,b=float(m.coef_[0,0]),float(m.intercept_[0]);print('a,b',a,b)
P=lambda y:1/(1+np.exp(-(a*y+b)))
for th in(.3,.4,.5,.6,.7,.8):
    o=[]
    for Y,G in((Yc,Gc),(Yt,Gt)):
        y,q=cand(Y,G);h=P(y)>=th;o+=[round(q[h].mean(),3),round(q[h].sum()/G.sum(),3),int(h.sum())]
    print(th,'cal P/R/n',o[:3],'test P/R/n',o[3:])
y,q=cand(Yt,Gt);p=P(y)
print('reliability',[(round(lo,1),round(float(q[(p>=lo)&(p<lo+.1)].mean()),2),int(((p>=lo)&(p<lo+.1)).sum())) for lo in np.arange(.3,1,.1)])
h=P(Yt)>=.5;fp=(h&~Gt).sum(0);names=np.array(L)[an];print('top false',[(names[i],int(fp[i]),int((h&Gt)[:,i].sum())) for i in np.argsort(-fp)[:10]])
json.dump([a,b],open('emb/ab.json','w'))
