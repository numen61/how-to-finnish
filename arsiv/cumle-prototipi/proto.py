import shutil,os,json
def rp(s,a,b):
    assert s.count(a)==1,(s.count(a),a[:80]);return s.replace(a,b)
O='cumle-site/';shutil.rmtree(O,ignore_errors=True);shutil.copytree('site',O)
shutil.copy('/tmp/tat/cumleler.json',O+'data/cumleler.json')
h=open(O+'index.html').read()
h=rp(h,'<title>Fince kelime aileleri</title>','<title>Fince cümleler denemesi</title>')
h=rp(h,'<a href="#ekler">Ekler</a>','<a href="#cumleler">Cümleler</a><a href="#ekler">Ekler</a>')
h=rp(h,'<footer>','<section id="cum" class="page" hidden></section>\n<footer>')
open(O+'index.html','w').write(h)
j=open(O+'app.js').read()
j=rp(j,"/* ---- gezinme ---- */",r'''/* ---- cümleler: her cümle kapıya dizilmiş mıknatıslar ---- */
let cum = null, cumN = 40;
async function loadCum() {
  const raw = await fetch('data/cumleler.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
  const by = new Map(raw.map(c => [c.w, c])), had = new Set(); cum = [];
  roots.forEach(r => [wordById.get('k-' + r.id), ...family(r.id)].forEach(w => { const c = by.get(w.w); if (c && !had.has(w.w)) { had.add(w.w); cum.push({ ...c, x: w, r, f: [w.w, w.tr, c.s, c.t].map(fold) }); } }));
}
const tiles = c => { let hit = false; return c.s.split(/\s+/).map(t => { const on = !hit && t.split(/[^\p{L}-]+/u).includes(c.m); hit ||= on; return `<span${on ? ' class="on"' : ''}>${esc(t)}</span>`; }).join(' '); };
async function drawCum() {
  const el = $('#cum');
  if (!cum) { el.innerHTML = '<h2>Cümleler</h2><p>Cümleler yükleniyor…</p>'; try { await loadCum(); } catch (e) { console.error(e); el.innerHTML = '<h2>Cümleler</h2><p>Cümleler yüklenemedi. Sayfayı yenile.</p>'; return; } if (document.body.dataset.v !== 'cumleler') return; }
  if (!$('#cumList')) {
    const opt = (k, a) => a.map(v => `<option value="${esc(v)}">${esc(v[0].toLocaleUpperCase('tr') + v.slice(1))}</option>`).join('');
    el.innerHTML = `<h2>Cümleler</h2><p>Renkli parça, altta yazan kelimenin cümledeki hâli. O kelimeye dokunursan ailesi açılır.</p>
<div class="filters"><select id="cLevel" aria-label="Seviye"><option value="">Tüm seviyeler</option>${opt('', LV)}</select><select id="cTheme" aria-label="Konu"><option value="">Tüm konular</option>${opt('', [...new Set(roots.map(r => r.theme).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')))}</select></div><p id="cumCount" role="status"></p><div id="cumList"></div>`;
    ['#cLevel', '#cTheme'].forEach(s => $(s).addEventListener('change', () => { cumN = 40; drawCum(); }));
  }
  const q = fold($('#q').value.trim()), lv = $('#cLevel').value, th = $('#cTheme').value;
  let hits = cum.filter(c => (!lv || c.x.lv === lv) && (!th || c.r.theme === th));
  if (q) { const s = c => c.f[0] === q || c.f[1].split(/[,;(]\s*/).some(t => t.trim() === q) ? 0 : c.f[0].startsWith(q) ? 1 : c.f[1].split(/[\s,;()]+/).some(t => t.startsWith(q)) ? 2 : c.f.some(t => t.split(/[^\p{L}\d-]+/u).some(p => p.startsWith(q))) ? 3 : 9; hits = hits.map(c => [s(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]); }
  $('#cumCount').textContent = hits.length ? `${hits.length.toLocaleString('tr')} kelimenin cümlesi` : 'Buna uyan cümle yok. Daha kısa bir parça dene ya da seviye ve konu seçimini kaldır.';
  let last = '';
  $('#cumList').innerHTML = hits.slice(0, cumN).map(c => {
    const head = !q && c.r.id !== last ? `<h3><span lang="fi">${esc(c.r.w)}</span> ailesi</h3>` : ''; last = c.r.id;
    return `${head}<article><p class="tiles" lang="fi">${tiles(c)}</p><p class="ctr">${esc(c.t)}</p><div class="cw"><button class="lnk" ${c.x.k ? `data-root="${esc(c.r.id)}"` : `data-word="${esc(c.x.id)}"`}><b lang="fi">${esc(c.w)}</b> ${esc(c.x.tr)}</button>${lvl(c.x.lv)}${sayBtn(c.s)}</div></article>`;
  }).join('') + (hits.length > cumN ? `<button class="btn main" data-cum>Daha fazla göster</button>` : '');
}

/* ---- gezinme ---- */''')
j=rp(j,"h === 'ekler' || h === 'kokler' ? h","h === 'ekler' || h === 'kokler' || h === 'cumleler' ? h")
j=rp(j,"$('#lib').hidden = v === 'alistirma' || v === 'ekler';","$('#lib').hidden = v === 'alistirma' || v === 'ekler' || v === 'cumleler'; $('#cum').hidden = v !== 'cumleler';")
j=rp(j,"else if (v === 'ekler') drawSufs();","else if (v === 'ekler') drawSufs(); else if (v === 'cumleler') drawCum();")
j=rp(j,"  else if ('say' in d) say(d.say);","  else if ('cum' in d) { const n = cumN; cumN += 40; drawCum(); document.querySelectorAll('#cumList article')[n]?.querySelector('button').focus({ preventScroll: true }); }\n  else if ('say' in d) say(d.say);")
j=rp(j,"const v = document.body.dataset.v; if (v !== 'aile'","const v = document.body.dataset.v; if (v === 'cumleler') { cumN = 40; drawCum(); return; } if (v !== 'aile'")
j=rp(j,"if (e.key === 'Enter') $('#list button')","if (e.key === 'Enter' && document.body.dataset.v !== 'cumleler') $('#list button')")
j=rp(j,".sufs>li,.bar,.ask'",".sufs>li,.bar,.ask,.tiles span'")
j=rp(j,"['#lib', '#prac', '#sufs']","['#lib', '#prac', '#sufs', '#cum']")
open(O+'app.js','w').write(j)
open(O+'looks.css','a').write('''
/* ---- cümleler ---- */
body[data-v=cumleler] footer{display:block}
#cum .filters{padding:20px 0 14px}#cumCount{font-weight:600}
#cumList h3{font-size:26px;margin:44px 0 4px}
#cumList article{padding:18px 0 14px}
.tiles{display:flex;flex-wrap:wrap;gap:6px 5px;font-size:clamp(20px,2.4vw,25px);line-height:1.2;font-weight:600}
.tiles span{max-width:100%;padding:6px 11px 8px;border-radius:3px;background:#fff;color:var(--cink);overflow-wrap:anywhere;box-shadow:0 1px 0 #fff inset,0 2px 3px color-mix(in srgb,var(--sh) 43%,transparent)}
.tiles .on{background:var(--ice);color:var(--onice);box-shadow:0 2px 3px color-mix(in srgb,var(--sh) 43%,transparent)}
.ctr{margin-top:10px;font-size:18px}
.cw{display:flex;flex-wrap:wrap;align-items:center;gap:2px 14px;margin-top:2px;font-size:16px}.cw .lnk{min-height:44px;font-weight:400}.cw .b1{margin-left:0}
#cumList>.btn{margin-top:24px}
@media(max-width:640px){nav a{padding:0 7px!important}}
''')
