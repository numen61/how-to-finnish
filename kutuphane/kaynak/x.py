import csv,collections
from openpyxl import Workbook
from openpyxl.styles import Font,PatternFill,Alignment
from openpyxl.utils import get_column_letter as L
D='/mnt/project-files/library/'
R=list(csv.DictReader(open(D+'roots.csv')));W=list(csv.DictReader(open(D+'words.csv')));K=list(csv.DictReader(open('/mnt/project-files/guide/ekler.csv')))
POS={'noun':'isim','verb':'fiil','adj':'sıfat','adv':'zarf','num':'sayı','pron':'zamir','postp':'edat','prep':'edat','det':'belirteç','intj':'ünlem','conj':'bağlaç'}
rn={r['root_id']:r for r in R};cnt=collections.Counter(w['root_id'] for w in W);wd={w['word_id']:w['word'] for w in W}
wb=Workbook();H=PatternFill('solid',fgColor='1F4E79');RF=PatternFill('solid',fgColor='DDEBF7')
LV={k:PatternFill('solid',fgColor=v) for k,v in {'A1':'D9EAD3','A2':'FFF2CC','B1':'F9CB9C','B1+':'EA9999'}.items()}
def sheet(t,h,rows,wid,first=False):
    ws=wb.active if first else wb.create_sheet();ws.title=t;ws.append(h)
    for r in rows:ws.append(r)
    for c in ws[1]:c.font=Font(bold=True,color='FFFFFF');c.fill=H
    for i,w in enumerate(wid,1):ws.column_dimensions[L(i)].width=w
    ws.freeze_panes='A2';ws.auto_filter.ref=ws.dimensions;return ws
ws=sheet('Kelimeler',['Kök','Kelime','Türkçe','Seviye','Parçalar','Parçaların anlamı','Tür','Örnek (Fince)','Örnek (Türkçe)','Kontrol'],
[[rn[w['root_id']]['root'],w['word'],w['meaning_tr'],w['level'],w['parts'],w['parts_tr'],w['type'],w['example_fi'],w['example_tr'],'anlamına bak' if w['tr_check']=='emin değilim' else 'köken belirsiz' if w['confidence']!='kesin' else ''] for w in W],[16,24,36,9,26,30,11,48,48,16],True)
for r in ws.iter_rows(min_row=2):
    if r[6].value=='kök':
        for c in r:c.fill=RF
    r[1].font=Font(bold=True)
    r[3].fill=LV[r[3].value];r[3].alignment=Alignment(horizontal='center')
    if r[3].value in('B1','B1+'):r[1].fill=LV[r[3].value]
    if r[9].value=='anlamına bak':r[9].fill=PatternFill('solid',fgColor='FFFF00')
b1={};
for w in W:
    if w['level'] in('B1','B1+'):
        t=rn[w['root_id']]
        if w['word'] not in b1 or (t['level']=='B1' and b1[w['word']][5]!='B1'):b1[w['word']]=[w['word'],w['meaning_tr'],t['root'],w['parts_tr'],t['theme'],t['level'],w['level']]
ws=sheet('B1 kelimeleri',['Kelime','Türkçe','Seviye','Kök','Parçaların anlamı','Tema'],[v[:2]+[v[6]]+v[2:5] for v in sorted(b1.values(),key=lambda v:v[6])],[26,40,9,18,34,14])
for r in ws.iter_rows(min_row=2):r[2].fill=LV[r[2].value];r[2].alignment=Alignment(horizontal='center')
byr=collections.defaultdict(list)
for w in W:
    if w['type']!='kök':byr[w['root_id']].append(w)
ws=sheet('Aileler',['Kök','Türkçe','Aile (türeyen kelimeler)'],[[r['root'],r['meaning_tr'],'\n'.join(w['word']+(f" [{w['level']}]" if w['level'] in('B1','B1+') else '')+' = '+w['meaning_tr'] for w in byr[r['root_id']])] for r in R],[18,28,70])
for r in ws.iter_rows(min_row=2):
    for c in r:c.alignment=Alignment(wrap_text=True,vertical='top')
    r[0].font=Font(bold=True)
sheet('Kökler',['Kök','Türkçe','Kelime türü','Seviye (tahmini)','Tema','Çekim gövdeleri','Ailedeki kelime sayısı','Not'],[[r['root'],r['meaning_tr'],POS.get(r['pos'],r['pos']),r['level'],r['theme'],r['stems'],cnt[r['root_id']]-1,r['note_tr']] for r in R],[16,26,12,10,14,26,12,60])
sheet('Ekler',['Ek','Tür','İşlevi','Türkçedeki en yakın ek','Örnekler'],[list(k.values())[:5] for k in K],[18,16,40,30,90])
UNS=[x.split('|') for x in open('/root/work/src/unsure.txt').read().split('\n') if x];mt={w['word']:w['meaning_tr'] for w in W}
sheet('Emin olmadıklarım',['Kelime','Şu anki Türkçesi','Neden emin değilim','Senin düzeltmen'],[[a,mt[a],b,''] for a,b in UNS],[26,44,80,40])
info=wb.create_sheet('Açıklama')
for l in [f'Fince kelime aileleri kütüphanesi: {len(R)} kök, {len({w["word"] for w in W})} farklı kelime, {len(W)} satır','',
'Kökler: her satır bir kelime ailesi. Kelimeler: her ailenin üyeleri; mavi satırlar kökün kendisi. Aileler: aynı bilginin kök başına tek satırlık hâli. Ekler: türetme ekleri.',
'Tür: "birleşik" iki kelimenin birleşimi (jää+kaappi), "türev" ekle türeyen (jäätää+-lö).',
'Bir kelime iki ailede de görünebilir: jääkaappi hem jää hem kaappi altındadır.',
'Seviye tahminidir, resmî bir liste değildir: kökün seviyesine, film altyazılarındaki sıklığa ve gözden geçirmeye dayanır. B1+, B1 içindeki en nadir kelimelerdir: film altyazılarında ilk 30.000 kelimeye girmeyenler. Günlük hayat ve sınav konularından olanlar elle B1\'de bırakıldı. Renkler: A1 yeşil, A2 sarı, B1 turuncu, B1+ kırmızı.',
'Türkçe anlamları Claude yazdı ve hepsini sözlük tanımlarıyla karşılaştırarak ikinci kez okudu. Bir insan tarafından kontrol edilmedi. Emin olunmayanlar "Emin olmadıklarım" sekmesinde.','',
'Kaynaklar: kelime yapısı English Wiktionary, kaikki.org üzerinden (CC BY-SA). Örnek cümleler Tatoeba (CC BY 2.0 FR). Türkçe karşılıklar İngilizce ve Türkçe Vikisözlük ile karşılaştırıldı (CC BY-SA). Sıklık sırası hermitdave/FrequencyWords, film altyazıları (CC BY-SA 4.0).']:info.append([l])
info.column_dimensions['A'].width=120;info['A1'].font=Font(bold=True,size=14)
for r in info['A']:r.alignment=Alignment(wrap_text=True,vertical='top')
wb.save(D+'fince-kelime-kutuphanesi.xlsx')
