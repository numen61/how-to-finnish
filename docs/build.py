"""library/*.csv -> data/*.json. Usage: python3 -I build.py LIBDIR OUTDIR
segs: kelimenin yazılışının [metin, tür] parçaları (r kök, s ek, c başka kelime); eq: sözlük biçimindeki [parça, anlam, tür]."""
import csv,json,re,sys,unicodedata
lib,out=sys.argv[1:3]
rd=lambda n:[{k:unicodedata.normalize('NFC',(v or '').strip()) for k,v in r.items() if k} for r in csv.DictReader(open(f'{lib}/{n}.csv',encoding='utf-8-sig'))]
def slug(s): return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode()).strip('-')
POS=dict(noun='isim',verb='fiil',adj='sıfat',adv='zarf',intj='ünlem',num='sayı',pron='zamir',name='özel ad',conj='bağlaç',postp='ilgeç',prep='ilgeç',prefix='ön ek',phrase='söz öbeği')
roots,words=rd('roots'),rd('words')
R={r['root_id']:r for r in roots};W={w['word_id']:w for w in words}
rid={}
for r in roots:
    s=slug(r['root']);n=s;i=2
    while n in rid.values(): n=f'{s}-{i}';i+=1
    rid[r['root_id']]=n
split=lambda s:[x.strip() for x in re.split(r'\s*\+\s*',s) if x.strip()]
def lcp(a,b):
    n=0
    for x,y in zip(a,b):
        if x!=y:break
        n+=1
    return n
# Ünsüz ve ünlü değişimiyle türeyen gövdeler
GOVDE={'sopia':'sov','katua':'kad','taata':'tak','kadota':'kato kate','viipyä':'viiv','uhka':'uha','sitoa':'sid','uupua':'uuv','luopua':'luov','ampua':'amm','pohtia':'pohd','tyytyä':'tyyd','noutaa':'noud','verrata':'vert','kohdella':'koht','pyytää':'pyyn','ahkera':'aher','kieltää':'kiell','kiertää':'kierr','hylätä':'hylk','hyökätä':'hyökk','vuotaa':'vuod','musiikki':'muus','jättää':'jät','myöntää':'myönn','puuttua':'puut','levätä':'lep','pelätä':'pelk pelo','tavata':'tap','paeta':'pak','maata':'mak','apu':'au','yksi':'yht yhd','yö':'ö','ajaa':'ai','ihminen':'inhimi','hyvä':'hyö','tehdä':'tek','nähdä':'näk näy','sataa':'sad','kuulla':'kuun','vetää':'ved','pitää':'pid','käydä':'käv','nousta':'nos','juosta':'juoks','tuntea':'tunn tut','leikata':'leikk','kipeä':'kiv','maku':'mais','viihtyä':'viihd','johtaa':'johd','unohtaa':'unohd','lähteä':'lähd lähe','syntyä':'synn','kääntää':'käänn','antaa':'ann','väki':'väi','taitaa':'taid','kulkea':'kulj','syksy':'syys','kansi':'kat','pukea':'puv','pitkä':'pid','häpeä':'häv','oppia':'op','ottaa':'ote otte','lentää':'lenn'}
def stems(r): return [r['root'].lower()]+GOVDE.get(r['root'].lower(),'').split()+[x.strip(' -').lower() for x in re.split(r'[,;/|]+',r['stems']) if x.strip(' -')]
fam={}
for w in words: fam.setdefault(w['root_id'],set()).add(w['word'].lower())
def rootlen(s,st): # s'nin başındaki kök uzunluğu; ekli biçimin eki sayılmaz
    return max(min(lcp(s,x),len(st[0])) for x in st)
def surface(w):
    r=R[w['root_id']];st=stems(r);word=w['word'];lw=word.lower();ps=split(w['parts']);bir=w['type'].startswith('bir')
    pieces=[(0,len(word),True)]
    if bir and len(ps)>1:
        lem=[p.strip('-').lower() for p in ps]
        def sc(p): return 99 if p==st[0] else 50 if p in fam[w['root_id']] else rootlen(p,st)
        k=max(range(len(lem)),key=lambda i:sc(lem[i]))
        cuts=[0];pos=0
        for j,b in enumerate(lem[1:],1):
            pos=max(range(pos+1,len(lw)),key=lambda i:(lcp(lw[i:],b),j==len(lem)-1 and i==len(lw)-len(b),-i),default=len(lw));cuts.append(pos)
        cuts.append(len(lw));pieces=[(cuts[i],cuts[i+1],i==k) for i in range(len(lem))]
    segs=[];good=0
    for a,b,main in pieces:
        if not main: segs.append([word[a:b],'c']);continue
        s=lw[a:b];o=0;n=rootlen(s,st);need=max(2,len(st[0])-2)
        if s and n<min(need,3):
            o2=max(range(len(s)),key=lambda i:rootlen(s[i:],st))
            if rootlen(s[o2:],st)>n:o=o2;n=rootlen(s[o:],st)
        good=n
        if o:segs.append([word[a:a+o],'c'])
        segs.append([word[a+o:a+o+n],'r'])
        if a+o+n<b:
            rest=word[a+o+n:b]
            segs.append([rest,'c' if bir and len(pieces)>1 and re.fullmatch('n|-|den|en',rest) else 's'])
    return [x for x in segs if x[0]],good
def eq(w):
    ps,tr=split(w['parts']),split(w['parts_tr'])
    if len(tr)!=len(ps): tr=(tr+['']*len(ps))[:len(ps)]
    f=fam[w['root_id']]
    return [[p,g.replace('(ek)','ek')]+(['s'] if p.startswith('-') else ['r'] if p.lower() in f else (lambda o:['x',rid[o['root_id']]] if o else ['c'])(other(p,w['root_id']))) for p,g in zip(ps,tr)]
# Parça başka bir ailedense o ailedeki satırı: önce kök, sonra ekle türeyen, en son birleşik
LEM={}
for w in sorted(words,key=lambda w:(w['type']!='kök',w['type'].startswith('bir'))): LEM.setdefault(w['word'].lower(),[]).append(w)
def other(p,own): return next((o for o in LEM.get(p.strip('-').lower(),[]) if o['root_id']!=own and o['root_id'] in R),None)
def mark(segs,w):
    # 'c' parçalarının içindeki başka aile köklerini 'x' yapar
    lem=[p.strip('-') for p in split(w['parts']) if not p.startswith('-')];out=[]
    for t,k in segs:
        if k!='c' or len(t)<2: out.append([t,k]);continue
        c=[(lcp(t.lower(),p.lower()),p) for p in lem];n,p=max(c,default=(0,''))
        o=other(p,w['root_id']) if n>=2 else None
        if not o: out.append([t,k]);continue
        if o['type']!='kök':
            s,_=surface(o)
            if ''.join(x[0] for x in s).lower()==t.lower():
                i=0
                for a,b in s: out.append([t[i:i+len(a)],'x' if b=='r' else b]);i+=len(a)
                continue
        st=stems(R[o['root_id']]);m=rootlen(t.lower(),st)
        if m<2: out.append([t,k]);continue
        out.append([t[:m],'x'])
        if t[m:]: out.append([t[m:],'c'])
    return out
# Okunup yanlış bulunan örnekler (kelime, cümlenin başı)
KOTU=[('','Nimesi? - Robotti'),('jää','Emme jää'),('tuli','Minulle tuli'),('oppi','Haluan oppia'),('kieliä','Mitä kieliä'),('kukkia','Hän sanoo'),('ilmaista','Jos se on ilmaista'),('äiti','Hän on kymmenen'),('puu','Puu taipui'),('lentokone','Lentokone lehtää'),('tuulilasi','Tuulilasi on meni')]
for w in words:
    if any(k in('',w['word']) and w['example_fi'].startswith(c) for k,c in KOTU): w['example_fi']=w['example_tr']=''
O=[];weak=[];ex={}
for w in words:
    if w['root_id'] not in R: print('kökü yok',w['word']);continue
    if w['type']=='kök': ex[w['root_id']]=(w['example_fi'],w['example_tr']);continue
    s,n=surface(w)
    if ''.join(x[0] for x in s)!=w['word'] or (w['type'].startswith('bir') and len(s)<2): print('SORUN',w['word'],w['parts'],s)
    if n<2: weak.append((w['word'],R[w['root_id']]['root'],w['parts']))
    if n<1: continue
    s=mark(s,w)
    p=W.get(w['parent_id'])
    o=dict(id=f"{rid[w['root_id']]}-{w['word']}",r=rid[w['root_id']],p=f"{rid[p['root_id']]}-{p['word']}" if p and p['type']!='kök' and p['root_id']==w['root_id'] else '',w=w['word'],tr=w['meaning_tr'],pos=POS.get(w['pos'],w['pos']),t='b' if w['type'].startswith('bir') else 't',segs=s,eq=eq(w),suf=w['suffix'],ex=w['example_fi'],extr=w['example_tr'],lv=w.get('level') or R[w['root_id']]['level'],
      c='Türkçe anlamından emin değiliz' if w.get('tr_check')=='emin değilim' else w['confidence'] not in('','kesin'),o=w.get('transparent','').startswith('hay'),f=int(w['freq_rank']) if w['freq_rank'].isdigit() else 0)
    O.append({k:v for k,v in o.items() if v or k=='tr'})
# kılavuzdaki "Akraba gibi görünen ama olmayanlar" uygulamada yer almaz
YASAK=('jäädä','maanantai')
for r in roots:
    if any(y in r['note_tr'] for y in YASAK): r['note_tr']=''
O=[x for x in O if x['w'] not in YASAK]
have={x['r'] for x in O}
RR=[{k:v for k,v in dict(id=rid[r['root_id']],w=r['root'],tr=r['meaning_tr'],level=r['level'],theme=r['theme'],st=r['stems'],note=r['note_tr'],ex=ex.get(r['root_id'],('',''))[0],extr=ex.get(r['root_id'],('',''))[1]).items() if v} for r in roots if rid[r['root_id']] in have]
dump=lambda f,x:open(f'{out}/{f}.json','w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(i,ensure_ascii=False,separators=(',',':')) for i in x)+'\n]')
dump('roots',RR);dump('words',O)
ids=[x['id'] for x in O]
print(len(RR),'kök',len(O),'satır',len({x['w'] for x in O}),'ayrı kelime; tekrar id',len(ids)-len(set(ids)),'anlamsız',sum(not x['tr'] for x in O),'ailesiz kök',[r['root'] for r in roots if rid[r['root_id']] not in have])
print('zayıf kök eşleşmesi',weak)
if len(sys.argv)>3:
    for x in O: print(x['r'],'|'.join(a+('*' if k=='r' else '°' if k=='x' else '') for a,k in x['segs']),'  ',' + '.join(a[0] for a in x['eq']))
