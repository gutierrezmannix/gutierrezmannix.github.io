# rep.py N [dir]: the errors with their code, then the steps with the lowest share of numbers
import json,re,sys,os,collections
S='/tmp/claude-0/s/795181015627/scratchpad'; N=int(sys.argv[1]); D=sys.argv[2] if len(sys.argv)>2 else S+'/r8/run'
os.chdir(D); src=open(S+'/r7/cc.py').read().replace('con/','')
sys.argv=['cc.py','0']; exec(src.split("print('\\nno R code")[0]); 
H=[x for k in range(4) for x in json.load(open('h%d.json'%k))]; O=[x for k in range(4) for x in json.load(open('o%d.json'%k))]
n=0
for x,o in zip(H,O):
    if x.get('skip') or o.get('skip'): continue
    for i,(s,r) in enumerate(zip(x['steps'],o['steps'])):
        if r['st']=='error':
            n+=1
            if n<=N: print('%s:%d  %s\n     R: %s\n     !! %s'%(x['id'],i,s['s'][:140],s['r'][:900].replace('\n','\n        '),r['err'][:200].replace('\n',' ')))
low=[p for p in P if p[3] in('ran','nocode') and p[4]<p[5]]; low.sort(key=lambda p:p[4]/max(1,p[5]))
print('\nLOW',len(low))
for p in low[:N]: print(p[0],p[1],p[2][:100],p[3],'%d/%d'%(p[4],p[5]),p[6] if len(p)>6 else '')
