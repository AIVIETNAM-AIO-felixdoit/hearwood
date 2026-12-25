exec(open('cv.py').read().split("def run(")[0])
gen=np.array([hash(n.split()[0]) for n in names]);W=lambda x:x.reshape(-1,K)
def keep(p,i,span):
    n=len(p);k=np.ones_like(p,bool);g=gen[i]
    for w in range(n):
        lo,hi=max(0,w-span),min(n,w+span+1)
        for j in range(K):
            if p[w,j]<.2:continue
            rival=(g[lo:hi]==g[w,j])&(i[lo:hi]!=i[w,j])
            if (p[lo:hi][rival]>p[w,j]).any():k[w,j]=0
    return k
P={}
for f in FS:
    X=lambda d:np.stack([d[0],d[1]],1)
    m=LogisticRegression(C=1e3).fit(np.concatenate([X(D[g]) for g in FS if g!=f]),np.concatenate([D[g][2] for g in FS if g!=f]));P[f]=W(m.predict_proba(X(D[f]))[:,1])
for span in(None,0,1,6,18):
    ks={f:np.ones_like(P[f],bool) if span is None else keep(P[f],W(D[f][4]),span) for f in FS}
    out=[]
    for t in(.35,.4,.5):
        a=b=c=0
        for f in FS:
            h=(P[f]>=t)&ks[f];q=W(D[f][2]);a+=q[h].sum();b+=h.sum();c+=D[f][3]
        out.append(f'{t}: P {a/b:.3f} R {a/c:.3f}')
    p=np.concatenate([P[f][ks[f]] for f in FS]);q=np.concatenate([W(D[f][2])[ks[f]] for f in FS])
    print('span',span,out,'rel',[(round(float(l),1),round(float(q[(p>=l)&(p<l+.1)].mean()),2)) for l in np.arange(.3,1,.1)])
