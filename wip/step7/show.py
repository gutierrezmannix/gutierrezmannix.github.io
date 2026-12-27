import json,sys,re
# show.py DIR ID STEP : command, R code, R output, console text
d,i=sys.argv[1],sys.argv[2]; st=[int(x) for x in sys.argv[3].split(',')]; n=int(sys.argv[4]) if len(sys.argv)>4 else 2500
for k in range(4):
    H=json.load(open(f'{d}/h{k}.json')); O=json.load(open(f'{d}/o{k}.json'))
    O={x['id']:x for x in O} if isinstance(O,list) else O
    for x in H:
        if x['id']!=i: continue
        for j in st:
            s=x['steps'][j]; print('>>>',s['s']); print('--- R'); print(s['r'][:n]); 
            o=O.get(i,{}); os=(o.get('steps') or o.get('out') or o); 
            try: print('--- out'); print(json.dumps(os[j],ensure_ascii=False).replace('\\n','\n')[:n])
            except Exception as e: print('?',e,str(o)[:300])
            print('--- console'); print(s.get('t','')[:n] if isinstance(s.get('t',''),str) else s.get('t'))
