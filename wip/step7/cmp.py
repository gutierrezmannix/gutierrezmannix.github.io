import json,re,math,sys
R={(x['kind'],x['id']):x for k in (0,1) for x in json.load(open('o%d.json'%k))}; H=json.load(open('h.json')); num=re.compile(r'-?\d*\.?\d+(?:e[-+]?\d+)?',re.I); only=sys.argv[1:]
for p in H['pages']:
    if only and p['id'] not in only: continue
    x=R[('page',p['id'])]
    if x['status']!='ran': print('%-14s %s %s'%(p['id'],x['status'],x.get('err','')[:80] if x['status']=='error' else '')); continue
    N=sorted(abs(float(t)) for t in num.findall(x['out'])); L=[]
    for t in p['tables']:
        tot=[0,0,0]; miss={}
        for r in t['rows']:
            for c,v in zip(t['columns'],r):
                if isinstance(v,(int,float)) and not isinstance(v,bool) and v==v and abs(v)>1e-12 and math.isfinite(v):
                    a=abs(v); d=min((abs(n-a)/a for n in N),default=9); k=0 if d<6e-7 else 1 if d<2e-3 else 2; tot[k]+=1
                    if k: miss.setdefault(str(c)[:12],[]).append('%.6g'%v+('~' if k==1 else ''))
        L.append('%s %d/%d/%d%s'%(t['title'][:30],*tot,(' '+'; '.join('%s: %s'%(c,','.join(m[:2])) for c,m in list(miss.items())[:4])) if tot[1]+tot[2] else ''))
    print('%-14s'%p['id'],' | '.join(L))
