# miss.py REGEX n [min share max]: steps whose command matches, with the numbers R does not print and R's code
import json,re,sys,os
S='/tmp/claude-0/s/795181015627/scratchpad'; os.chdir(S+'/r8/run'); rx=re.compile(sys.argv[1]); N=int(sys.argv[2]); full=len(sys.argv)>3
H={x['id']:x for k in range(4) for x in json.load(open('h%d.json'%k))}; O={x['id']:x for k in range(4) for x in json.load(open('o%d.json'%k))}
P=json.load(open('P.json')) if os.path.exists('P.json') else []
n=0
for p in sorted(P,key=lambda p:p[4]/max(1,p[5])):
    if p[4]>=p[5] or not rx.search(p[2]): continue
    n+=1
    if n>N: break
    s=H[p[0]]['steps'][p[1]]; o=O[p[0]]['steps'][p[1]]
    print('== %s:%d %s  %s %d/%d missing %s'%(p[0],p[1],p[2][:120],p[3],p[4],p[5],p[6] if len(p)>6 else ''))
    print('   R: '+s['r'][:1500].replace('\n','\n      '))
    if full: print(s['text'][:2500]); print('--- R prints'); print(o.get('out','')[:2500])
print(n)
