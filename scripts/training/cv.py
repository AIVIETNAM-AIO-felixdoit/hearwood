import warnings;warnings.filterwarnings('ignore')
exec(open('cal.py').read().split("cal=[load")[0])
FS=['PER_004','PER_005','PER_009','PER_012','PER_014','PER_019'];K=12
D={}
for f in FS:
    Y,G=load(f);Y=Y[:,an];G=G[:,an];n=len(Y)
    i=np.argpartition(-Y,K,1)[:,:K];r=np.arange(n)[:,None];top=np.full(Y.shape,0,'float32');top[r,i]=Y[r,i]  # only what the app keeps
    # support: 2nd-best score of the same species within +-90 s, excluding the window itself
    sup=np.zeros_like(top)
    for w in range(n):
        lo,hi=max(0,w-18),min(n,w+19);b=top[lo:hi].copy();b[w-lo]=0;sup[w]=np.sort(b,0)[-2]
    D[f]=(Y[r,i].ravel(),sup[r,i].ravel(),G[r,i].ravel(),G.sum(),np.broadcast_to(i,(n,K)).ravel())
names=np.array(L)[an]
def run(feat,ths=(.3,.35,.4,.5,.6)):
    res={t:[0,0,0] for t in ths};per={};pp=[];qq=[]
    for f in FS:
        X=np.concatenate([feat(D[g]) for g in FS if g!=f]);y=np.concatenate([D[g][2] for g in FS if g!=f])
        m=LogisticRegression(C=1e3).fit(X,y);p=m.predict_proba(feat(D[f]))[:,1];q=D[f][2];pp.append(p);qq.append(q)
        for t in ths:
            h=p>=t;res[t][0]+=q[h].sum();res[t][1]+=h.sum();res[t][2]+=D[f][3]
        h=p>=.4;c=collections.Counter(names[D[f][4][h&~q]]);per[f]=(round(q[h].mean(),2),int(h.sum()),c.most_common(4))
    for t,(a,b,c) in res.items():print(' thr',t,'precision',round(a/b,3),'recall',round(a/c,3),'n',b)
    p=np.concatenate(pp);q=np.concatenate(qq);print(' reliability',[(round(float(lo),1),round(float(q[(p>=lo)&(p<lo+.1)].mean()),2)) for lo in np.arange(.2,1,.1) if ((p>=lo)&(p<lo+.1)).any()])
    return per
print('score only');[print('  ',k,v) for k,v in run(lambda d:d[0][:,None]).items()]
print('score + support');[print('  ',k,v) for k,v in run(lambda d:np.stack([d[0],d[1]],1)).items()]
F=lambda d:np.stack([d[0],d[1]],1)
m=LogisticRegression(C=1e3).fit(np.concatenate([F(D[g]) for g in FS]),np.concatenate([D[g][2] for g in FS]));print('final',m.coef_,m.intercept_)
