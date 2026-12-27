# cc.py: classifies every logged step: refused / no R code / R error / share of the calculator's decimals that R also prints
import json,re,collections,sys
C=collections.Counter(); P=[]; ERR=collections.defaultdict(list); NC=collections.Counter()
num=re.compile(r'(?<![\w.])[-+]?(?:\d+\.\d*|\.\d+|\d+)(?:[eE][-+]?\d+)?(?![\w])')
def nums(t): return [m.group(0) for m in num.finditer(re.sub(r'(?<=\d),(?=\d{3}\b)','',t))]
def dec(s): 
    m=re.match(r'[-+]?\d*\.?(\d*)(?:[eE]([-+]?\d+))?$',s); return len(m.group(1))-int(m.group(2) or 0)
def base(c):
    c=re.sub(r'^\s*(?:(?:quietly|qui|capture|cap|noisily|noi|version \S+:?)\s+)*','',c); w=re.split(r'[\s,(]',c.strip()); return ' '.join(w[:2]) if w[0] in('estat','mi','svy:','graph','estimates','power','ci','sts','twoway','ereturn','return') else (w[0] if w else '')
for k in ([int(z) for z in sys.argv[2]] if len(sys.argv)>2 else range(4)):
    H=json.load(open('con/h%d.json'%k)); O=json.load(open('con/o%d.json'%k))
    for x,o in zip(H,O):
        if x.get('skip'): C['case skipped: '+x['skip'][:20]]+=1; continue
        if o.get('skip'): C['R case '+o['skip'][:18]]+=1; ERR['CRASH'].append(x['id']); continue
        if isinstance(o.get('head'),dict) and o['head'].get('st')=='error': ERR['HEAD '+o['head']['err'][:80]].append(x['id'])
        for i,(s,r) in enumerate(zip(x['steps'],o['steps'])):
            st=r['st']; b=base(s['s'])
            if st=='refused': C['refused']+=1; continue
            if st=='comment':
                D=[n for n in nums(s['text']) if '.' in n]; q=bool(re.match(r'\s*(qui|cap)',s['s'])) or not D; C['no R code, '+('prints no numbers' if q else 'PRINTS NUMBERS')]+=1
                if not q: NC[b]+=1; P.append((x['id'],i,s['s'],'nocode',0,len(D)))
                continue
            if st=='error': C['R ERROR']+=1; e=r['err']; ERR[re.sub(r"'[^']*'|‘[^’]*’",'_',e.replace('\n',' '))[:90]].append('%s:%d %s'%(x['id'],i,s['s'][:60])); P.append((x['id'],i,s['s'],'error',0,0)); continue
            D=[n for n in nums(s['text']) if '.' in n and len(re.sub(r'[^0-9]','',n).lstrip('0'))>=3]
            if not D: C['ran, nothing to compare']+=1; continue
            RN=[]
            for n in set(nums(r.get('out',''))):
                try: RN.append((abs(float(n)),dec(n)))
                except: pass
            hit=0; miss=[]
            for n in D:
                v=abs(float(n)); d=dec(n); ok=any(abs(v-a)<=0.5001*10**(-d)+0.5001*10**(-e) and (min(d,e)>=2 or a==v or len(re.sub(r'\D','',n))>=3) for a,e in RN); hit+=ok
                if not ok: miss.append(n)
            f=hit/len(D); C['ran: '+('all numbers' if f==1 else '80-99%' if f>=.8 else '40-80%' if f>=.4 else '1-40%' if f>0 else 'NONE')]+=1; P.append((x['id'],i,s['s'],'ran',hit,len(D),miss[:12]))
json.dump(P,open('con/P.json','w'))
for a,b in sorted(C.items(),key=lambda z:-z[1]): print('%5d %s'%(b,a))
print('\nno R code although it prints numbers:',NC.most_common(60))
print('\nerrors:'); 
for e,l in sorted(ERR.items(),key=lambda z:-len(z[1]))[:int(sys.argv[1]) if len(sys.argv)>1 else 70]: print(len(l),e,'|',l[0], '|' ,l[-1] if len(l)>1 else '')
