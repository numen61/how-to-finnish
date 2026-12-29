import csv,json,re,sys
sys.path.insert(0,'/root/work')
from graph import N
old={r['word'] for r in csv.DictReader(open('/mnt/project-files/library/words.csv'))}
xc=json.load(open('/root/data/xc.json'));seen=set();A=[];B=[];O=[]
for r in csv.DictReader(open('/tmp/lib/words.csv')):
    w=r['word']
    if w in seen:continue
    seen.add(w)
    if w in old:
        if r['tr_check']=='gözden geçirildi' and int(r['root_id'][1:])<=467:O.append(f"{w}={r['meaning_tr']} :: {', '.join(xc[w])[:60]}")
        continue
    g=re.sub(r'\(.*?\)','',N[w]['g'][0])[:34].strip() if w in N else '-'
    if r['tr_check']=='gözden geçirildi':A.append(f"{w}={r['meaning_tr']} :: {', '.join(xc[w])[:60]} :: {g}")
    elif r['tr_check']!='eşleşti':B.append(f"{w}={r['meaning_tr']}|{g}")
m=sys.argv[1]
print({'a':len(A),'b':len(B),'o':len(O)});print('\n'.join({'a':A,'b':B,'o':O}[m]))
