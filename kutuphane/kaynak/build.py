import sys,re,csv,json,glob,collections
sys.path.insert(0,'/root/work')
from graph import N,fam,comps,E
sys.path.insert(0,'/root/work')
OUT=sys.argv[1] if len(sys.argv)>1 else '/tmp/lib/'
roots=[];TR={};FL={};rows=[]
EXTRA={}
for l in open('/root/work/src/extra.txt') if glob.glob('/root/work/src/extra.txt') else []:
    if '|' in l:a,b=l.strip().split('|')[:2];EXTRA[a]=b
for f in sorted(glob.glob('/root/work/src/[0-9]*.txt')):
    for l in open(f):
        l=l.strip()
        if not l:continue
        if l[0]=='#':
            a=l[1:].split('|');roots.append({'root':a[0],'tr':a[1],'lv':a[2],'th':a[3],'note':a[4] if len(a)>4 else '','w':[]});TR.setdefault(a[0],a[1])
        else:
            for it in l.split('; '):
                p=it.split('|')
                if len(p)<2:print('BAD',it);continue
                roots[-1]['w'].append((p[0],p[1],p[2] if len(p)>2 else ''))
                TR.setdefault(p[0],p[1])
TR.update({k:v for k,v in EXTRA.items() if k not in TR})
OVR={}
for l in open('/root/work/src/parts.txt') if glob.glob('/root/work/src/parts.txt') else []:
    if '|' in l:a,b=l.strip().split('|')[:2];OVR[a]=[[x,'s' if x[0]=='-' else 'p' if x[-1]=='-' else 'w'] for x in b.split('+')]
SUF={}
for r in csv.DictReader(open('/mnt/project-files/guide/ekler.csv')):
    for x in re.split(r'[/ ,()]+| ve ',r['ek']):
        if x.startswith('-'):SUF[x]=r['ek']
SUF.update({'-ö':'-o/-ö','-o':'-o/-ö','-y':'-u/-y','-u':'-u/-y'})
CUR=''
def cm(w):
    if CUR+'/'+w in OVR:return OVR[CUR+'/'+w]
    if w in OVR:return OVR[w]
    return N[w]['c'] if w in N else []
PTR=dict(l.strip().split('|') for l in open('/root/work/src/ptr.txt') if '|' in l)
XC=json.load(open('/root/data/xc.json'))
UNC=re.compile(r'\b(possibly|probably|perhaps|uncertain|unclear|unknown|disputed|alternatively)\b',re.I)
NOEX=set(open('/root/work/src/noex.txt').read().split()) if glob.glob('/root/work/src/noex.txt') else set()
errs=[];miss=collections.Counter()
W=[];R=[];wid=0
seenroot=set()
for i,r in enumerate(roots,1):
    if r['root'] in seenroot:errs.append(('duproot',r['root']));continue
    seenroot.add(r['root']);rid=f'r{i:03d}'
    CUR=r['root']
    n=N.get(r['root'])
    if not n:errs.append(('noroot',r['root']));continue
    st=[v for k,v in n['forms'].items() if re.fullmatch('[a-zäöåA-ZÄÖšž]+',v)]
    R.append([rid,r['root'],r['tr'],n['p'],r['lv'],r['th'],' / '.join(dict.fromkeys(st)),r['note']])
    ids={r['root']:f'{rid}w00'};W.append([ids[r['root']],rid,'',r['root'],r['tr'],n['p'],'kök','','','',n['r'] or '','','','','kesin','Wiktionary (köken), Claude (Türkçe)','evet'])
    ent=[];mine={w:(t,f) for w,t,f in r['w']}
    f0=fam(r['root'])
    for w in mine: 
        if w not in N and w not in OVR:errs.append(('noword',r['root'],w))
    def parent(w,depth=0):
        # nearest listed ancestor via components
        cs=[c.strip('-') for c,t in cm(w) if t!='s']
        for c in cs:
            if c==r['root'] or c in mine and c!=w:return c
        if depth<6:
            for c in cs:
                if c!=w:
                    p=parent(c,depth+1)
                    if p and p!=w:return p
        return None
    par={w:parent(w) for w in mine}
    k=0
    todo=list(mine)
    done={r['root']}
    order=[]
    while todo:
        nx=[w for w in todo if par[w] in done]
        if not nx:
            for w in todo:errs.append(('unlinked',r['root'],w,cm(w)))
            break
        for w in nx:order.append(w);done.add(w);todo.remove(w)
    for w in order:
        k+=1;ids[w]=f'{rid}w{k:02d}';t,fl=mine[w];cs=cm(w);nw=sum(x=='w' for _,x in cs)
        typ='birleşik' if nw>1 or any(x=='p' and c!='epä-' for c,x in cs) else 'türev'
        ptr=[]
        for c,x in cs:
            if x=='s':ptr.append('(ek)')
            else:
                if c not in TR and c.strip('-') not in TR:miss[c]+=1
                ptr.append(re.split('[;,(]',TR.get(c) or TR.get(c.strip('-'),'?'))[0].strip())
        suf=[SUF.get(c,c) for c,x in cs if x=='s']
        W.append([ids[w],rid,ids[par[w]],w,t,(N[w]['p'] if w in N else 'noun'),typ,'+'.join(c for c,_ in cs),PTR.get(w,'+'.join(ptr)),' + '.join(suf),(N[w]['r'] if w in N else '') or '','','','','kontrol edilmeli' if '?' in fl or (w not in OVR and typ=='türev' and UNC.search(N[w]['et'])) else 'kesin',('Claude (yapı ve Türkçe)' if w in OVR else 'Wiktionary (köken), Claude (Türkçe)'),'hayır' if 'h' in fl else 'evet'])
def norm(s):return s.replace('İ','i').replace('I','ı').lower().replace('â','a').replace('î','i').replace('û','u')
def st(s):return {x[:max(4,len(x)-3)] if len(x)>4 else x for x in re.findall(r'\w+',norm(s)) if len(x)>1}
def agree(a,b):
    b=set().union(*(st(x) for x in b));return any(x.startswith(y) or y.startswith(x) for x in st(a) for y in b)
if __name__=='__main__':
    for e in errs:print(e)
    print('missing parts:',' '.join(miss))
    print(len(R),len(W),len({w[3] for w in W}))

    import os
    pairs=json.load(open('/root/data/pairs.json'))
    SRC='Tatoeba'
    own=collections.defaultdict(set)
    ok=lambda v:re.fullmatch('[a-zäöåšž-]{2,}',v)
    for w,n in N.items():
        for v in [w]+list(n['forms'].values()):
            if ok(v.lower()):own[v.lower()].add(w)
    idx=collections.defaultdict(list)
    for a,b,f,t in pairs:
        for x in set(re.findall(r'[\wäöå-]+',f.lower())):idx[x].append((len(f),a,b,f,t))
    ex={}
    for w in W:
        n=N.get(w[3]);fs={v.lower() for v in [w[3]]+(list(n['forms'].values()) if n else [])}
        fs={v for v in fs if ok(v) and own[v]<={w[3]}}
        c=sorted(x for f in fs for x in idx.get(f,()) if x[0]>=8 and x[1]+'/'+w[3] not in NOEX and 'NO/'+w[3] not in NOEX)
        if c:
            _,a,b,f,t=c[0];w[11:14]=[f,t,f'Tatoeba fi:{a} tr:{b}'];ex[w[3]]=(a,f,t)
        w.append('eşleşti' if w[3] in XC and agree(w[4],XC[w[3]]) else 'gözden geçirildi' if w[3] in XC else 'karşılaştırılamadı')
    # duzeltmeler: ayni kelime her ailede ayni Turkceyi alir
    FIX=dict(x.split('|') for x in open('/root/work/src/fix.txt').read().split('\n') if x)
    UNS=dict(x.split('|') for x in open('/root/work/src/unsure.txt').read().split('\n') if x)
    have={w[3] for w in W};print('fix/unsure/keep not found:',[x for x in [*FIX,*UNS] if x not in have],[x for x in open('/root/work/src/keep_b1.txt').read().split() if x not in have])
    for w in W:
        if w[3] in FIX:w[4]=FIX[w[3]]
        if w[3] in UNS:w[17]='emin değilim'
    for r in R:
        if r[1] in FIX:r[2]=FIX[r[1]]
    os.makedirs(OUT,exist_ok=True)
    # tahmini kelime seviyesi: kokun seviyesi taban, altyazi sikligi ile yukselir; B1 = B1 ve ustu
    EV={'ev','yemek','giyim','vücut','aile','renkler','sayılar','zaman','hayvan','okul','alışveriş','ulaşım'}
    RT={r[0]:r for r in R};L=['A1','A2','B1'];lv={}
    for w in W:
        r=RT[w[1]];base=L.index(r[4]) if r[4] in L else 2;f=w[10] or 10**6
        if w[6]=='kök':k=base
        else:
            k=0 if f<=1200 else 1 if f<=5000 or (f==10**6 and r[4]=='A1' and r[5] in EV and w[16]=='evet') else 2
            k=max(base,k)
        lv[w[3]]=min(k,lv.get(w[3],2))
    for fn,k in(('lvl_a2',1),('lvl_a1',0)):
        for x in open(f'/root/work/src/{fn}.txt').read().split():
            if x in lv:lv[x]=min(lv[x],k)
    KEEP=set(open('/root/work/src/keep_b1.txt').read().split())
    kok={w[3] for w in W if w[6]=='kök'}
    # B1+ : B1 icinde altyazi sikligi 30.000'den sonra kalan ya da hic gecmeyenler (kokler ve elle tutulan B1 konulari haric)
    def lab(w):
        k=lv[w[3]]
        return L[k] if k<2 or w[3] in kok or w[3] in KEEP or (w[10] and int(w[10])<=30000) else 'B1+'
    for w in W:w.append(lab(w))
    def wr(fn,h,rows):
        with open(OUT+'/'+fn,'w',newline='',encoding='utf-8') as f:c=csv.writer(f);c.writerow(h.split(','));c.writerows(rows)
    wr('roots.csv','root_id,root,meaning_tr,pos,level,theme,stems,note_tr',R)
    wr('words.csv','word_id,root_id,parent_id,word,meaning_tr,pos,type,parts,parts_tr,suffix,freq_rank,example_fi,example_tr,example_source,confidence,source,transparent,tr_check,level',W)
    print('examples',len(ex));json.dump(ex,open('/tmp/ex.json','w'),ensure_ascii=False);print(collections.Counter(w[14] for w in W),collections.Counter(w[17] for w in W))
