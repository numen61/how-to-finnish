import json,re,collections,simplemma
T='/tmp/tat/'
def S(l):
    d={}
    for x in open(T+f'{l}_sentences.tsv',encoding='utf-8'):
        a=x.rstrip('\n').split('\t');d[a[0]]=a[2]
    return d
def K(f):
    d=collections.defaultdict(list)
    for x in open(T+f+'.tsv'):
        a,b=x.split()[:2];d[a].append(b)
    return d
fi,tr=S('fin'),S('tur');ft,fe,et=K('fin-tur_links'),K('fin-eng_links'),K('eng-tur_links')
W=json.load(open('/home/user/site/data/words.json'));R=json.load(open('/home/user/site/data/roots.json'))
mean=collections.defaultdict(set)
for x in W+R:mean[x['w']].add(x['tr'])
low=lambda s:s.replace('İ','i').replace('I','ı').lower()
STOP={'bir','şey','için','olan','olmak','etmek','yapmak','ile','kişi','gibi','biri','yer','veya','daha','çok','olarak'}
def stems(ms):
    o=set()
    for m in ms:
        for t in re.findall(r'[a-zçğıöşüâîû]+',low(m)):
            if t in STOP or len(t)<2:continue
            if t[-3:] in('mek','mak') and len(t)>4:t=t[:-3]
            o.add(t if len(t)<=4 else t[:max(4,len(t)-2)])
    return o
def hit(st,s):
    ws=re.findall(r'[a-zçğıöşüâîû]+',low(s))
    return any((w.startswith(t) if len(t)>3 else w==t or w.startswith(t) and len(w)<=len(t)+5) or (len(t)>3 and t[-1] in'kçpt' and w.startswith(t[:-1]+dict(k='ğ',ç='c',p='b',t='d')[t[-1]])) for w in ws for t in st)
BAD=re.compile(r'\b(tapp|murha|seks|huor|perse|paska|vittu|raiska|itsemurh|natsi|hitler|alasto|kuoli|kuoll|terrori|ase\b|juutal|islam|kristi|jumala|allah|rasist|yhdyn|neeker|homo|huume|orja|kidut|tecavüz|ırkçı|zenci)',re.I)
ST={k:stems(v) for k,v in mean.items()}

NEGF=re.compile(r"\b(en|et|ei|emme|ette|eivät|älä|älkää|enkä|etkä|eikä|ettei|etten|eivätkä|emmekä|ilman|\w+(?:maton|mätön|matta|mättä|tto\w*|ttö\w*))\b",re.I)
NEGT=re.compile(r"değil|yok|hiç|asla|m[ae]([zdmyknl]|$|\b)|m[ıiuü]yor|s[ıiuü]z|\bne\b|hayır|imkans",re.I)
NAMES=['Tom','Mary']
names=lambda s:{n for n in('Tom','Mary','Mari','John','Ken') if re.search(r'\b'+n,s)}
NOEX=set(open('/mnt/project-files/library/kaynak/noex.txt').read().split())
lem=lambda t:{t.lower(),simplemma.lemmatize(t,'fi'),simplemma.lemmatize(t.lower(),'fi')}
PUH=lambda s:bool(re.search(r"\b(mä|sä|mun|sun|mulla|sulla|mua|sua|tän|tää|toi|oon|oo|\w+ks|\w+ksä|Ooksä|mitäs)\b",s,re.I))
XX={('miehinen','miehistä'),('istuin','istuin'),('näkyä','näytä'),('arvio','arvioin'),('vaihto','vaihdoin'),('arvonlisävero','alv')}
C=collections.defaultdict(list);seen=set()
for i,s in fi.items():
    if BAD.search(s) or not 8<=len(s)<=90 or s in seen:continue
    tok=re.findall(r'[A-Za-zÅÄÖåäö-]+',s)
    if not 2<=len(tok)<=13 or not(s[0].isupper() or s[0].isdigit()):continue
    ts={t:0 for t in ft.get(i,[]) if t in tr};pv=collections.Counter(t for e in fe.get(i,[]) for t in et.get(e,[]) if t in tr)
    for t in pv:ts.setdefault(t,1)
    if not ts:continue
    seen.add(s);L=[(t,[w for w in lem(t) if w in mean]) for t in tok]
    neg=bool(NEGF.search(s));kn=[(t,w) for t,w in L if w]
    for t,p in ts.items():
        x=tr[t]
        if len(x)>110 or ('?' in s)!=('?' in x) or BAD.search(x):continue
        if p and (neg and not NEGT.search(x) or names(s)-names(x) and not {'Mari'}&names(s) or re.findall(r'\d+',s)!=re.findall(r'\d+',x)):continue
        if p and not neg and re.search(r'\b(değil|yok|asla)\b',low(x)):continue
        h=[(a,[w for w in b if hit(ST[w],x)]) for a,b in kn];cov=sum(bool(b) for a,b in h)/max(1,len(kn))
        if p and len(kn)>1 and cov<.5:continue
        for a,b in h:
            for w in b:
                if w not in NOEX and (w,a.lower()) not in XX:C[w].append((p*1.2-cov*2-min(pv[t],4)*.15+PUH(s)*1.5+abs(len(tok)-6)*.12,i,s,x,a,p))
use=collections.Counter();pick={}
for x in R+W:
    if x.get('ex') and x['w'] not in pick:
        a=[t for t in re.findall(r'[A-Za-zÅÄÖåäö-]+',x['ex']) if x['w'] in lem(t)]
        if not a:continue
        sid=next((i for i in C.get(x['w'],[]) if i[2]==x['ex']),None)
        pick[x['w']]=(x['ex'],x['extr'],a[0],sid[1] if sid else '',0);use[x['ex']]+=1
for w in sorted(set(C)-set(pick),key=lambda w:len(C[w])):
    c=min(C[w],key=lambda c:c[0]+use[c[2]]*1.0);pick[w]=(c[2],c[3],c[4],c[1],c[5]);use[c[2]]+=1
out=[dict(w=w,s=v[0],t=v[1],m=v[2]) for w,v in pick.items()]
json.dump(out,open('/tmp/tat/cumleler.json','w'),ensure_ascii=False,separators=(',',':'))
json.dump(pick,open('/tmp/tat/pick.json','w'),ensure_ascii=False)
print(len(pick),'dolaylı',sum(v[4] for v in pick.values()),'tekrar eden',sum(v>1 for v in use.values()),'en çok',use.most_common(2))
lv={};
for x in W+R:lv[x['w']]=x.get('lv') or x['level']
for l in('A1','A2','B1','B1+'):print(l,sum(v==l for v in lv.values()),sum(lv[w]==l for w in pick))

import os
pos={x['w']:x.get('pos','kök') for x in W}
o=[]
for w,v in pick.items():
    a=v[2].lower();n=len(os.path.commonprefix([a,w]))
    if n<len(w)*.55 or (a!=w and re.search(r'(oin|sin|uin|ein|yin|öin|imme|vat|vät|tte)$',a) and pos.get(w) not in('fiil','fiil ')):o.append(w+'='+'/'.join(mean[w])[:18]+'<'+v[2])
print(len(o),'; '.join(o))
