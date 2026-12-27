# agg.py DIR: by command: steps with an error, and the numbers R does not print
import json,sys,os,collections,re
S='/tmp/claude-0/s/795181015627/scratchpad'; os.chdir(sys.argv[1]); P=json.load(open('P.json'))
er=collections.Counter(); ms=collections.Counter(); tot=collections.Counter(); st=collections.Counter()
def nm(c):
    w=c.split(':')[-1].split() if re.match(r'(qui|cap|noi)',c) else c.split(); w=[x for x in w if x not in('quietly','qui','capture','noisily')]
    if not w: return '?'
    k=w[0].rstrip(',')
    if k in('estat','estimates','estimate','sts','power','ci','mi','matrix','svy:'): k+=' '+(w[1].rstrip(',') if len(w)>1 else '')
    return k
for p in P:
    k=nm(p[2]); tot[k]+=1
    if p[3]=='error': er[k]+=1
    elif p[3] in('ran','nocode'): ms[k]+=p[5]-p[4]; st[k]+=p[4]<p[5]
print('errors',sum(er.values())); print(', '.join('%s %d'%x for x in er.most_common(60)))
print('missing',sum(ms.values())); print(', '.join('%s %d/%d'%(k,v,st[k]) for k,v in ms.most_common(110)))
