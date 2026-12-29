import re
L='/home/user/lab/';js=open(L+'app.js').read();css=open(L+'looks.css').read();html=open(L+'index.html').read()
def rp(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a); return s.replace(a,b)
def cut(s,a,b):
    i=s.index(a);j=s.index(b,i);return s[:i]+s[j:]
base=css[css.index('/* ---- stillerin ortak'):css.index('/* ---- 1. ağaç')]
halka=css[css.index('/* ---- 1. ağaç'):css.index('/* ---- 2. dev')]
kapi=css[css.index('/* ---- 3. buzdolabı'):]
strip=css[:css.index('/* ---- 5 renk')]
SK=js[js.index("/* 1. Ağaç halkaları:"):js.index("/* ---- gezinme ---- */")]
sH=SK[:SK.index('/* 2. Dev')];sK=SK[SK.index('/* 3. Buz'):]
def common(j,looks):
    j=cut(j,"/* 1. Ağaç halkaları:","/* ---- gezinme ---- */")
    return j
fonts='family=Archivo:wdth,wght@62..125,400..900&family=Baloo+2:wght@500..800&family=Bitter:wght@400..700&family=Familjen+Grotesk:wght@400..700&family=Hepta+Slab:wght@400..800'
desc=re.search(r'<meta name="claude:search" content="([^"]*)">',html)[0]
# ---------- buzdolabı
P=[('buz','Buz mavisi',['#8ccbd3','#c8202f','#1f9a5b','#fff6bf']),('pembe','Pembe',['#f8b6ba','#dd4027','#0093a5','#b7c2a9']),('tereyagi','Tereyağı',['#fdbf68','#006eb8','#fff200','#1e0e3f']),('nane','Nane',['#96d1aa','#b71f57','#099197','#112f2c']),('portakal','Portakal',['#f15a30','#fbe6a0','#253122','#b6bfc1']),('celik','Çelik',['#b6bfc1','#f15a30','#00b49b','#111314']),('gece','Gece yeşili',['#004f46','#fcb315','#a62c37','#c0a9b3'])]
j=common(js,0)
j=rp(j,"/* ---- gezinme ---- */",sK+"/* ---- gezinme ---- */")
i=j.index('const LOOKS = [');k=j.index('];',i)+2
j=j[:i]+'const LOOKS = [\n'+''.join(f"  ['{a}', '{b}', {c}],\n" for a,b,c in P)+'];'+j[k:]
j=rp(j,"look = '';\nconst skin = () => SKINS[look];","look = 'buz';\nconst skin = () => SKINS.kapi;")
j=j.replace('deneme-gorunum','buzdolabi-renk').replace('deneme-tema','buzdolabi-tema')
j=re.sub(r"\$\('#bar'\)\.innerHTML = .*","$('#bar').innerHTML = `<span>Kapının rengi</span>${LOOKS.map(b).join('')}`;",j)
j=re.sub(r"\n  \$\('#mode'\)\.hidden = .*","",j)
j=rp(j,"document.documentElement.dataset.look = k;","document.documentElement.dataset.look = 'kapi'; document.documentElement.dataset.pal = k;")
j=j.replace("(look === 'blok' || look === 'kapi')","true").replace("(look === 'blok' ? $('.big') : $('.join'))","$('.join')")
j=rp(j,"if (kept?.look !== undefined) look = kept.look;","if (LOOKS.some(l => l[0] === kept?.look)) look = kept.look;")
j=j.replace('fince-deneme-ilerleme','buzdolabi-deneme-ilerleme')
j=rp(j,'(i * 2 + r.w.length) % 4','(i + r.w.length) % 4')
open('fridge/app.js','w').write(j)
k=kapi
k=k[:k.index(':root[data-look=kapi]')]+k[k.index('[data-look=kapi] body{'):]
k=rp(k,"linear-gradient(100deg,#a4dae0 0,#8ccbd3 34%,#83c3cc 78%,#74b4be 100%)","linear-gradient(100deg,color-mix(in srgb,var(--bg) 82%,#fff) 0,var(--bg) 34%,color-mix(in srgb,var(--bg) 95%,#000) 78%,color-mix(in srgb,var(--bg) 87%,#000) 100%)")
k=rp(k,'nav a:hover{background:#ffffff66}','nav a:not([aria-current]):hover{background:color-mix(in srgb,var(--ink) 14%,transparent)}')
k=re.sub(r'#0f3a44(\w\w)',lambda m:f'color-mix(in srgb,var(--sh) {int(m[1],16)*100//255}%,transparent)',k)
k=re.sub(r'\.m0\{.*?\}\.m1\{.*?\}\.m2\{.*?\}\.m3\{.*?\}',''.join(f'.m{i}{{color:var(--l{i})}}' for i in range(4))+'.top h2 span{--d:color-mix(in srgb,currentColor 62%,#000)}',k)
k=rp(k,'#fff6bf','var(--note)');k=rp(k,'#ff8d92,#e02a38 45%,#a81624','color-mix(in srgb,var(--ice) 45%,#fff),var(--ice) 45%,color-mix(in srgb,var(--ice) 72%,#000)')
k=rp(k,'#13272c88','color-mix(in srgb,var(--ink) 70%,transparent)')
k=rp(k,'.door .btn{background:#fff;border-color:#fff}.door .btn.main{background:var(--ice);border-color:var(--ice)}','.door .btn{background:#fff;border-color:#fff;color:var(--cink)}.btn.main,.door .btn.main{background:var(--btn);border-color:var(--btn);color:var(--onbtn)}')
k=rp(k,'.mag .k-r{background:var(--ice);color:#fff;','.mag .k-r{background:var(--ice);color:var(--onice);')
k=rp(k,'.mag span{padding:8px 0 10px;background:#fff}','.mag span{padding:8px 0 10px;background:#fff;color:var(--cink)}')
k=rp(k,'.mag .k-x{color:var(--root2)}','[data-look=kapi] .mag .k-x{color:var(--root2)}')
k+='''
/* kartların üstündeki yazı kapının renginden bağımsız */
[data-look=kapi] :is(#q,select,.picks button,.opts button,#ans,#list button:not([aria-current]),.fb,.sufs>li,.note,.tray button:not([aria-pressed=true]),.top .tr,.ask){--ink:var(--cink);--soft:var(--csoft);color:var(--cink)}
[data-look=kapi] .ask{width:fit-content;max-width:100%;padding:4px 18px 10px;background:#fff;border-radius:4px;box-shadow:0 3px 4px color-mix(in srgb,var(--sh) 44%,transparent);letter-spacing:-.01em}
[data-look=kapi] #prac .opts button:disabled{color:var(--csoft)}[data-look=kapi] #prac .opts .yes{color:var(--ok)}[data-look=kapi] #prac .opts .no{color:var(--berry)}
[data-look=kapi] #prac .fb :is(.soft,p){color:var(--cink)}
[data-look=kapi] .bar{background:#fff}[data-look=kapi] .bar i{background:var(--btn)}
[data-look=kapi] :focus-visible{outline-color:var(--ink)}

/* ---- kapı renkleri; buz mavisi dışındakiler Sanzo Wada'nın birleşimlerinden ---- */
:root[data-look=kapi]{color-scheme:light;--ink:#13272c;--soft:#33484d;--cink:#13272c;--csoft:#33484d;--tint:#fff;--line:var(--soft);--icesoft:#fff;--hot:#fff;--hotink:var(--ice);--band:#fff;--onice:#fff;--btn:var(--ice);--onbtn:var(--onice);
--berry:#7a4300;--ok:#0c6240;--b1:#ffd23f;--b1ink:#13272c;--plus:#13272c;--plusink:#ffd23f;
--bg:#8ccbd3;--sh:#0f3a44;--ice:#c8202f;--root:#b51525;--root2:#0d5c86;--note:#fff6bf;--l0:#e02a38;--l1:#6b34a8;--l2:#1c63c4;--l3:#16834a}
/* 264 */
:root[data-pal=pembe]{--bg:#f8b6ba;--sh:#6b2329;--ink:#3a1417;--soft:#5e3135;--cink:#33191b;--csoft:#60454a;--ice:#c9351d;--root:#b52c15;--root2:#006574;--berry:#7a4300;--note:#e2ead6;--l0:#dd4027;--l1:#007888;--l2:#fff7f0;--l3:#8f2412;--b1:#b7c2a9;--b1ink:#26301b;--plus:#006574;--plusink:#fff}
/* 295 */
:root[data-pal=tereyagi]{--bg:#fdc97c;--sh:#5c3a00;--ink:#1e0e3f;--soft:#44345c;--cink:#1e0e3f;--csoft:#50456a;--ice:#006eb8;--root:#005f9f;--root2:#7a2d8c;--note:#fff894;--l0:#006eb8;--l1:#7a2d8c;--l2:#1e0e3f;--l3:#fff;--b1:#fdbf68;--b1ink:#1e0e3f;--plus:#1e0e3f;--plusink:#fff200}
/* 271 */
:root[data-pal=nane]{--bg:#96d1aa;--sh:#123c2c;--ink:#112f2c;--soft:#27484a;--cink:#112f2c;--csoft:#3b5654;--ice:#b71f57;--root:#a81a4e;--root2:#066a6f;--note:#fbdde6;--l0:#b71f57;--l1:#06757b;--l2:#112f2c;--l3:#fff;--b1:#96d1aa;--b1ink:#112f2c;--plus:#112f2c;--plusink:#b9ecca}
/* 303 */
:root[data-pal=portakal]{--bg:#f8835b;--sh:#4f1604;--ink:#1c2619;--soft:#1c2619;--cink:#253122;--csoft:#4b5647;--ice:#b33a13;--root:#a93510;--root2:#2f6236;--btn:#253122;--onbtn:#fbe6a0;--note:#fbe6a0;--l0:#fbe6a0;--l1:#253122;--l2:#fff;--l3:#253122;--b1:#fbe6a0;--b1ink:#253122;--plus:#253122;--plusink:#fbe6a0}
/* 340 */
:root[data-pal=celik]{--bg:#b6bfc1;--sh:#2b3335;--ink:#111314;--soft:#363c3e;--cink:#111314;--csoft:#4a5153;--ice:#c5401a;--root:#b53814;--root2:#006d5e;--note:#d2f2ec;--l0:#cf4417;--l1:#00806e;--l2:#111314;--l3:#fff;--b1:#b6bfc1;--b1ink:#111314;--plus:#111314;--plusink:#fff}
[data-pal=celik] body{background:repeating-linear-gradient(90deg,#ffffff12 0 1px,#0000 1px 3px,#0000000a 3px 4px,#0000 4px 7px) fixed,linear-gradient(100deg,#cfd6d8 0,#b6bfc1 30%,#c6cdcf 55%,#adb6b8 80%,#a2abad 100%) fixed}
/* 338 */
:root[data-pal=gece]{--bg:#004f46;--sh:#001a16;--ink:#fff1d2;--soft:#d6dcc8;--cink:#0b2f2a;--csoft:#47605a;--ice:#a62c37;--root:#a62c37;--root2:#00624f;--btn:#fcb315;--onbtn:#0b2f2a;--note:#ffdf97;--l0:#fcb315;--l1:#ded0d6;--l2:#fcb315;--l3:#e4616c;--b1:#fcb315;--b1ink:#0b2f2a;--plus:#0b2f2a;--plusink:#fcb315}
'''
k=rp(k,'.top h2 span{--d:color-mix(in srgb,currentColor 62%,#000)}','.top h2 span{--d:color-mix(in srgb,currentColor 62%,var(--sh))}')
open('fridge/looks.css','w').write(strip.replace('/* ---- deneme şeridi','/* ---- renk şeridi')+base+k)
h=html.replace('Fince site denemeleri','Buzdolabı kapısı renkleri').replace(desc,'<meta name="claude:search" content="Fince kelime ailesi sözlüğü, buzdolabı kapısı görünümü: kökün yanına mıknatıs parçalar yapıştırıp kelime kurarsın. Üstteki şeritten kapının 7 rengi arasında geçilir. Finnish-Turkish word family dictionary, fridge magnet style, colour palettes.">')
h=rp(h,'<button id="mode">Koyu tema</button>','');h=h.replace(fonts,'family=Baloo+2:wght@500..800&family=Bitter:wght@400..700&family=Familjen+Grotesk:wght@400..700').replace('aria-label="Görünüm seç"','aria-label="Kapının rengini seç"')
open('fridge/index.html','w').write(h)
# ---------- ağaç halkaları
j=common(js,0);j=rp(j,"/* ---- gezinme ---- */",sH+"let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => document.body.dataset.v === 'aile' && drawFam(), 120); });\n\n/* ---- gezinme ---- */")
i=j.index('const LOOKS = [');e=j.index('\n}\n',j.index('function setLook'))+3
j=j[:i]+"const look = 'halka', skin = () => SKINS.halka, made = new Set();\n"+j[e:]
j=re.sub(r"\n  if \('look' in d\) .*\n  else if \(b\.id === 'mode'\) .*\n  else if","\n  if",j)
j=re.sub(r"\n  else if \('open' in d && \(look === 'blok'.*","",j)
j=rp(j,"  if (mode) document.documentElement.dataset.theme = mode;\n","");j=rp(j,"  if (kept?.look !== undefined) look = kept.look;\n","")
j=rp(j,"  setLook(look); route();\n  $('#bar [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });","  route();")
j=rp(j,"ses, open, look }","ses, open }").replace('fince-deneme-ilerleme','agac-halkalari-ilerleme')
open('halka/app.js','w').write(j)
open('halka/looks.css','w').write(base+rp(halka,'line-height:1.25;margin-top:6px','line-height:1.25;margin-top:14px'))
h=html.replace('Fince site denemeleri','Ağaç halkaları').replace(desc,'<meta name="claude:search" content="Ağaç halkaları görünümü: kök ağacın özünde, kelimeler zorluğa göre halkalarda. Fince kelime aileleriyle çalışan, başka projelerde de kullanılabilecek örnek. Tree ring word map, Finnish-Turkish.">')
h=re.sub(r'<div id="lab">.*\n','',h);h=h.replace(fonts,'family=Hepta+Slab:wght@400..800').replace('<html lang="tr">','<html lang="tr" class="skin" data-look="halka">')
open('halka/index.html','w').write(h)
