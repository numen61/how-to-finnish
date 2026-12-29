import csv,json,re,sys
G=[('isim','İsim yapan ekler'),('sıfat','Sıfat yapan ekler'),('zarf','Zarf yapan ekler'),('fiil','Fiilden yeni fiil yapan ekler'),('ön ek','Ön ek')]
o=[]
D=dict(isim='isimden',fiil='fiilden',sıfat='sıfattan')
def K(t):
    a,b=(t.split('→')+[''])[:2] if '→' in t else ('','')
    return ' ya da '.join(D[x] for x in a.split('/'))+' '+' ya da '.join(b.split('/')) if b else 'sıfatın başına gelip olumsuzunu'
for r in csv.DictReader(open(sys.argv[1],encoding='utf-8')):
    t=r['tur'].split('→')[-1].split('/')[0].strip()
    eg=[]
    for e in r['ornekler'].split(';'):
        a,b=[x.strip().split(' ',1) for x in e.split('→')]
        a,b=(a+[''])[:2],(b+[''])[:2]
        eg.append([a[0],a[1],b[0],b[1]])
    s=r['ek'];v=[x.strip(' -()') for x in re.split(r'/| ve |\(|\)',s) if x.strip(' -()')]
    o.append(dict(id=v[0],v=v,s=s.replace('/',' / '),g=dict(G)[t],k=K(r['tur']),tr=r['islev_tr'],like=r['turkce_en_yakin'],eg=eg))
o.sort(key=lambda x:[g[1] for g in G].index(x['g']))
open(sys.argv[2],'w',encoding='utf-8').write('[\n'+',\n'.join(json.dumps(i,ensure_ascii=False) for i in o)+'\n]')
print(len(o),[x['v'] for x in o])
