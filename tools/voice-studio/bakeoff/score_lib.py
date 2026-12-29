import re
def norm(t):
    t=re.sub(r"[\u064B-\u0652\u0670\u0640]","",t.lower())
    t=re.sub("[أإآ]","ا",t).replace("ى","ي").replace("ة","ه").replace("ؤ","و").replace("ئ","ي")
    return " ".join(re.sub(r"[^\w\s]"," ",t).split())
def cer(a,b):
    a,b=norm(a),norm(b); p=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        q=[i]
        for j,y in enumerate(b,1): q.append(min(p[j]+1,q[-1]+1,p[j-1]+(x!=y)))
        p=q
    return p[-1]/max(1,len(a))
def summary(rows,models):
    out=[]
    for m in models:
        a=[r for r in rows if r["model"]==m]; g=[r for r in a if r["ok"]]
        out.append((m,len(g),len(a),sum(r["cer"] for r in g)/len(g) if g else None,sum(r["sim"] for r in g)/len(g) if g else None))
    return out
