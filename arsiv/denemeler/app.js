{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// Aramada nokta ve şapka farkı aranmaz: "jaa" yazınca jää bulunur.
const fold = s => String(s ?? '').toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
const fiLow = s => s.trim().toLocaleLowerCase('fi').normalize('NFC').replace(/\s+/g, ' ');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DAY = 864e5, GAPS = [0, 1, 3, 7, 16, 35, 90]; // kutuya göre kaç gün sonra tekrar sorulacağı
const today = () => { const d = new Date(); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / DAY); };

let roots = [], words = [], items = [], sufs = [], meta = {};
const byRoot = new Map(), rootById = new Map(), rootByWord = new Map(), wordById = new Map();
let cur = '', open = '', kind = '', ses = null;

/* ---- ilerleme: önce tarayıcıda, varsa hesapta ---- */
const KEY = 'fince-deneme-ilerleme';
let prog = {};
try { prog = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
let cloud = null; // {db, base}
const shard = w => 'h' + w.codePointAt(0);
const queue = new Map();
function saveCloud(w) {
  if (!cloud) return;
  const s = shard(w), run = async () => {
    const part = Object.fromEntries(Object.entries(prog).filter(([k]) => shard(k) === s));
    try { await cloud.db.doc(cloud.base + '/' + s).set({ w: part }); } catch (e) { console.warn('ilerleme hesaba yazılamadı', e); }
  };
  queue.set(s, (queue.get(s) || Promise.resolve()).then(run));
}
function setProg(w, box) {
  prog[w] = { b: box, d: today() + GAPS[box], t: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch {}
  saveCloud(w);
}
async function linkCloud() {
  try {
    const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
    const id = await user?.id();
    if (!db || !id) return;
    const base = 'data/users/' + id, snap = await db.collection(base).get(), theirs = new Set();
    if (snap.metadata?.fromCache) return;
    let changed = false;
    snap.docs.forEach(d => Object.entries(d.data().w || {}).forEach(([k, v]) => {
      if (!prog[k] || v.t > prog[k].t) { prog[k] = { ...v }; changed = true; }
      if (prog[k].t === v.t) theirs.add(k);
    }));
    cloud = { db, base };
    new Set(Object.keys(prog).filter(k => !theirs.has(k)).map(shard)).forEach(s => saveCloud(Object.keys(prog).find(k => shard(k) === s)));
    if (changed) { try { localStorage.setItem(KEY, JSON.stringify(prog)); } catch {} if (!ses) route(); }
  } catch (e) { console.warn('hesap kaydı kullanılamıyor', e); }
}
const status = w => { const p = prog[w.w]; return !p ? '' : p.b >= 5 ? 'öğrenildi' : p.d <= today() ? 'tekrar zamanı' : 'çalışılıyor'; };

/* ---- seslendirme: önce cihazın Fince sesi ---- */
let tts = null;
const fiVoice = () => { try { return speechSynthesis.getVoices().find(v => /^fi/i.test(v.lang)); } catch {} };
function say(text) {
  const v = fiVoice();
  if (v) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text); u.voice = v; u.lang = 'fi-FI'; u.rate = .9; speechSynthesis.speak(u); }
  else tts?.speak(text, { language: 'fi', rate: .9 }).catch(() => {});
}
const sayBtn = (t, cls = 'lnk') => (tts || fiVoice()) ? `<button class="${cls}" data-say="${esc(t)}">Dinle</button>` : '';

/* ---- liste ve arama ---- */
function drawList() {
  const q = fold($('#q').value.trim()), th = $('#fTheme').value, lv = $('#fLevel').value;
  let html = '';
  const rs = roots.filter(r => (!th || r.theme === th) && (!lv || r.level === lv || !!q));
  if (!q) {
    html = rs.map(r => rootBtn(r, (byRoot.get(r.id) || []).length)).join('');
  } else {
    const score = (w, tr) => { const f = fold(w), t = fold(tr); return f === q || t === q ? 0 : f.startsWith(q) ? 1 : t.split(/[\s,;()]+/).some(x => x.startsWith(q)) ? 2 : f.includes(q) || t.includes(q) ? 3 : 9; };
    const ok = new Set(rs.map(r => r.id));
    const hits = rs.map(r => ({ s: score(r.w, r.tr), h: () => rootBtn(r, (byRoot.get(r.id) || []).length) }));
    const had = new Set();
    words.forEach(w => ok.has(w.r) && (!lv || w.lv === lv) && !had.has(w.w) && had.add(w.w) && hits.push({ s: score(w.w, w.tr), h: () => `<button data-word="${esc(w.id)}"><b><span lang="fi">${esc(w.w)}</span>${lvl(w.lv)}</b><i>${esc(w.tr)}</i><small lang="fi">${esc(rootById.get(w.r).w)}</small></button>` }));
    html = hits.filter(x => x.s < 9).sort((a, b) => a.s - b.s).slice(0, 80).map(x => x.h()).join('');
  }
  $('#list').innerHTML = html || `<p>Bu aramaya uyan kelime yok. Kelimenin daha kısa bir parçasını dene${th || lv ? ' ya da konu ve seviye seçimini kaldır' : ''}.</p>`;
}
const rootBtn = (r, n) => `<button data-root="${esc(r.id)}"${r.id === cur ? ' aria-current="true"' : ''}><b><span lang="fi">${esc(r.w)}</span>${lvl(r.level)}</b><i>${esc(r.tr)}</i><small>${n} kelime</small></button>`;

/* ---- aile ---- */
function family(id) { // türeyen kelime, türediği kelimenin hemen altına gelir
  const all = [...(byRoot.get(id) || [])].sort((a, b) => (a.f || 1e6) - (b.f || 1e6)), out = [], seen = new Set();
  const add = w => { if (seen.has(w.id)) return; seen.add(w.id); out.push(w); all.filter(x => x.p === w.id).forEach(add); };
  all.filter(w => !w.p || !all.some(x => x.id === w.p)).forEach(add); all.forEach(add);
  return out;
}
const sufOf = w => { const v = (w.suf || '').split(/[\/,\s()]+/).map(x => x.replace(/^-|-$/g, '')).filter(Boolean); return v.length && (sufs.find(s => s.v[0] === v[0] || s.v[1] === v[0] && s.v.length < 3) || sufs.find(s => s.v.includes(v[0]) && (v.length < 2 || !s.v[1] || s.v.includes(v[1])))) || null; };
const LV = ['A1', 'A2', 'B1', 'B1+'], rankLv = l => Math.max(0, LV.indexOf(l));
const lvl = l => l === 'B1' || l === 'B1+' ? `<span class="b1${l === 'B1+' ? ' plus' : ''}" title="${l} seviyesinde kelime">${l}</span>` : '';
const segHtml = s => `<span class="${s[1] === 'x' ? 'x' : ''}">${esc(s[0])}</span>`;
function rowHtml(w) {
  const i = Math.max(0, w.segs.findIndex(s => s[1] === 'r')), pre = w.segs.slice(0, i), post = w.segs.slice(i + 1), on = open === w.id;
  return `<li><button class="row" data-open="${esc(w.id)}" aria-expanded="${on}" aria-label="${esc(w.w + ': ' + w.tr + (rankLv(w.lv) > 1 ? ', ' + w.lv : ''))}">
<span class="pre" lang="fi">${pre.map(segHtml).join('<wbr>')}</span><span class="run" lang="fi"><b>${esc(w.segs[i][0])}</b>${post.map(s => '<wbr>' + segHtml(s)).join('')}${lvl(w.lv)}</span>
<span class="mean">${esc(w.tr)}${status(w) ? `<em>${status(w)}</em>` : ''}</span></button>${on ? detHtml(w) : ''}</li>`;
}
const eqHtml = w => `<div class="eq" lang="fi">${w.eq.map(s => `<span class="${s[2] === 's' ? 'suf' : s[2] === 'c' ? '' : s[2]}">${esc(s[0])}<small lang="tr">${esc(s[1])}</small></span>`).join('<span>+</span>')}</div>`;
function detHtml(w) {
  const par = wordById.get(w.p), suf = sufOf(w);
  const links = [...new Set(w.eq.map(s => s[2] === 'x' && rootById.get(s[3])))].filter(Boolean);
  return `<div class="det">${eqHtml(w)}
<p class="soft">${w.t === 'b' ? 'Birleşik kelime' : 'Ekle türeyen kelime'}${w.pos ? ', ' + esc(w.pos) : ''}${w.lv ? `, ${esc(w.lv)} seviyesi` : ''}${w.lit ? `. Kelime kelime: ${esc(w.lit)}` : ''}${par ? `. <span lang="fi">${esc(par.w)}</span> (${esc(par.tr)}) kelimesinden` : ''}.</p>
${suf ? `<p><b class="suf" lang="fi">${esc(suf.s)}</b> ${esc(suf.tr)}</p>` : ''}
${w.ex ? `<p class="ex"><b lang="fi">${esc(w.ex)}</b><span>${esc(w.extr)}</span></p>` : ''}
${w.c ? `<p class="warn">Bu satır henüz doğrulanmadı${w.c === true ? '' : ': ' + esc(w.c)}.</p>` : ''}
<div class="detacts">${sayBtn(w.w)}${links.map(r => `<button class="lnk" data-root="${esc(r.id)}"><span lang="fi">${esc(r.w)}</span> ailesine git</button>`).join('')}${status(w) !== 'öğrenildi' ? `<button class="lnk" data-know="${esc(w.id)}">Bunu biliyorum</button>` : ''}</div></div>`;
}
function drawFam() {
  const r = rootById.get(cur); if (!r) return;
  if (skin()) return skin()();
  const all = family(cur), nT = all.filter(w => w.t === 't').length, nB = all.length - nT, lvs = ['B1', 'B1+'].map(l => [l, all.filter(w => w.lv === l).length]).filter(x => x[1] && x[1] < all.length);
  const shown = all.filter(w => !kind || w.t === kind || w.lv === kind);
  $('#fam').innerHTML = `<div class="sheet"><div class="word"><h2 lang="fi"${r.w.length > 8 ? ' class="long"' : ''}>${esc(r.w)}</h2><span class="tr">${esc(r.tr)}</span>${lvl(r.level)}</div>
${r.ex ? `<p class="note"><b lang="fi">${esc(r.ex)}</b><br>${esc(r.extr)}</p>` : ''}${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}
<div class="acts"><button class="btn main" data-train="${esc(cur)}">Bu aileyi çalış</button>${sayBtn(r.w, 'btn')}</div>
${(nT && nB) || lvs.length ? `<div class="seg" role="group" aria-label="Kelime türü">${[['', `Hepsi (${all.length})`], ['t', `Ekle türeyen (${nT})`], ['b', `Birleşik (${nB})`]].filter(([k]) => !k || (nT && nB)).concat(lvs.map(([l, n]) => [l, `${l} (${n})`])).map(([k, l]) => `<button data-kind="${k}" aria-pressed="${k === kind}">${l}</button>`).join('')}</div>` : ''}</div>
<div class="fam">${all.some(w => w.segs.some(s => s[1] === 'x')) ? `<p class="key"><b lang="fi">${esc(r.w)}</b> bu ailenin kökü, <b class="x">bu renktekiler</b> başka ailelerin kökü.</p>` : ''}
<ol id="words"><li class="size" aria-hidden="true">${[...new Set(shown.map(w => w.segs.find(s => s[1] === 'r')[0]))].map(t => `<b>${esc(t)}</b>`).join('')}</li>${shown.map(rowHtml).join('')}<li class="end" aria-hidden="true"></li></ol></div>`;
}

/* ---- alıştırma ---- */
const due = () => { const seen = new Set(); return items.filter(w => prog[w.w] && prog[w.w].d <= today() && !seen.has(w.w) && seen.add(w.w)); };
// Aynı ailenin kelimeleri birbirine karışmasın diye bir oturuma en çok 4 yeni kelime girer.
const easy = (a, b) => (b.k || 0) - (a.k || 0) || Math.max(1, rankLv(a.lv)) - Math.max(1, rankLv(b.lv)) || (a.p ? 1 : 0) - (b.p ? 1 : 0) || (a.f || 1e6) - (b.f || 1e6);
function start(rootId) {
  const fam = [...(rootId ? [wordById.get('k-' + rootId)] : []), ...(byRoot.get(rootId) || [])], uniq = a => a.filter((w, i) => a.findIndex(x => x.w === w.w) === i);
  const old = due(), fresh = fam.filter(w => !prog[w.w]).sort(easy).slice(0, 4);
  let list = rootId ? uniq([...fresh, ...shuffle(old.filter(w => w.r === rootId)), ...shuffle(old.filter(w => w.r !== rootId))]).slice(0, 8) : shuffle(old).slice(0, 10);
  if (!list.length) list = shuffle(fam).slice(0, 4);
  if (!list.length) return;
  ses = { root: rootId || '', ids: shuffle(list).sort((a, b) => (b.k || 0) - (a.k || 0)).map(w => w.id), i: 0, n: list.length, good: 0, miss: [], seen: [] };
  ask(); go('alistirma');
}
function ask() {
  const w = wordById.get(ses.ids[ses.i]); ses.res = null; ses.near = false; ses.hint = false; ses.val = '';
  ses.mode = (prog[w.w]?.b || 0) >= 1 && !ses.miss.includes(w.id) ? 'yaz' : w.o && !prog[w.w] && !ses.seen.includes(w.id) ? 'tanit' : 'sec';
  if (ses.mode === 'sec') {
    const far = shuffle(w.k ? items.filter(x => x.k) : words).filter(x => x.r !== w.r), near = w.k ? [] : shuffle(byRoot.get(w.r)), opts = [w.tr];
    for (const x of [near[0], ...far, ...near]) { if (opts.length > 3) break; if (x && !opts.includes(x.tr) && x.w !== w.w) opts.push(x.tr); }
    ses.opts = shuffle(opts);
  }
}
function answer(val) {
  const w = wordById.get(ses.ids[ses.i]); if (ses.res) return;
  let good;
  if (ses.mode === 'sec') good = val === w.tr;
  else {
    if (!val.trim()) return;
    const same = items.filter(x => x.tr === w.tr).map(x => fiLow(x.w));
    good = same.includes(fiLow(val)); ses.val = val;
    if (!good && !ses.near && fold(val.trim()) === fold(w.w)) { ses.near = true; return draw(); } // yalnız ä/ö noktaları eksik
  }
  ses.res = good ? 'good' : 'bad'; ses.val = val;
  const again = ses.miss.includes(w.id), b = prog[w.w]?.b || 0;
  if (good) { if (!again) ses.good++; setProg(w.w, again ? 1 : Math.min(b + (ses.hint ? 0 : 1), 6) || 1); }
  else { setProg(w.w, 0); if (!again) { ses.miss.push(w.id); ses.ids.push(w.id); } }
  draw(); $('#next')?.focus();
}
function draw() {
  const el = $('#prac');
  if (!ses) {
    const d = due(), n = Object.keys(prog).length, ok = Object.values(prog).filter(p => p.b >= 5).length;
    const next = roots.map(r => ({ r, k: (byRoot.get(r.id) || []).filter(w => !prog[w.w]).length })).filter(x => x.k).slice(0, 12);
    el.innerHTML = `<h2>Alıştırma</h2><p>Yeni bir kelimede önce anlamı parçalarından tahmin edersin. Bir sonraki sefer Fincesini kendin yazarsın. Bildiğin kelime 1, 3, 7, 16, 35 ve 90 gün arayla yeniden sorulur. Birbirine karışmasınlar diye bir aileden tek seferde en çok 4 yeni kelime gelir.</p>
<div class="stats"><div><b>${d.length}</b>bugün tekrar edilecek</div><div><b>${n}</b>çalışılan kelime</div><div><b>${ok}</b>öğrenilen kelime</div></div>
${d.length ? '<button class="btn main" data-train="">Tekrara başla</button>' : ''}
${next.length ? `<h3 style="margin-top:32px">Yeni bir aile seç</h3><div class="picks">${next.map(({ r, k }) => `<button data-train="${esc(r.id)}"><b><span lang="fi">${esc(r.w)}</span>${lvl(r.level)}</b>${esc(r.tr)}, ${k} yeni kelime</button>`).join('')}</div><p class="soft" style="margin-top:14px">Başka bir kökle başlamak için onu yukarıdan ara, sonra “Bu aileyi çalış” düğmesine bas.</p>` : ''}`;
    return;
  }
  if (ses.i >= ses.ids.length) {
    el.innerHTML = `<h2>${ses.n} kelimeden ${ses.good} tanesini ilk denemede bildin</h2>${ses.miss.length ? `<p>Şunlar yarın yeniden gelecek:</p><ul style="margin-top:12px">${ses.miss.map(id => wordById.get(id)).map(w => `<li><b lang="fi">${esc(w.w)}</b> ${esc(w.tr)}</li>`).join('')}</ul>` : ''}
<div class="detacts" style="margin-top:28px">${ses.root ? `<button class="btn main" data-train="${esc(ses.root)}">Aynı aileyle devam et</button>` : ''}<button class="btn" data-quit>Alıştırmayı bitir</button></div>`;
    return;
  }
  const w = wordById.get(ses.ids[ses.i]);
  if (ses.mode === 'tanit') {
    el.innerHTML = `<div class="bar"><i style="width:${100 * ses.i / ses.ids.length}%"></i></div><p>Bu kelimenin anlamı parçalarından çıkmıyor. Önce tanı, birazdan sorulacak.</p><div class="ask" lang="fi">${esc(w.w)}</div><div class="fb"><h3>${esc(w.tr)}</h3>${w.k ? '' : eqHtml(w)}${w.ex ? `<p class="ex"><b lang="fi">${esc(w.ex)}</b><span>${esc(w.extr)}</span></p>` : ''}<div class="detacts"><button class="btn main" id="next" data-seen>Tanıdım</button>${sayBtn(w.w)}</div></div><p style="margin-top:28px"><button class="lnk soft" data-quit>Alıştırmadan çık</button></p>`;
    $('#next').focus({ preventScroll: true }); return;
  }
  const parts = w.segs.map(s => `<span class="${s[1] === 'r' || s[1] === 'x' ? s[1] : ''}">${esc(s[0])}</span>`).join('<wbr>');
  const mid = ses.mode === 'sec'
    ? `<p>${w.k ? 'Bu kök ne demek?' : 'Parçalarına bak. Sence ne demek?'}</p><div class="ask" lang="fi">${parts}</div>
<div class="opts">${ses.opts.map(o => `<button data-pick="${esc(o)}"${ses.res ? ' disabled' : ''} class="${ses.res && o === w.tr ? 'yes' : ses.res && o === ses.val ? 'no' : ''}">${esc(o)}</button>`).join('')}</div>`
    : `<p>Fincesini yaz</p><div class="ask">${esc(w.tr)}</div>${ses.hint ? eqHint(w) : ''}
<form id="typed"><input id="ans" lang="fi" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Fince kelime" value="${esc(ses.val)}"${ses.res ? ' disabled' : ''}>${ses.res ? '' : `<button type="button" class="btn k" data-key="ä">ä</button><button type="button" class="btn k" data-key="ö">ö</button><button class="btn main">Kontrol et</button>${ses.hint ? '' : '<button type="button" class="btn" data-hint>İpucu</button>'}`}</form>
${ses.near && !ses.res ? '<p class="warn" style="margin-top:12px">Harfler doğru ama ä ya da ö noktaları farklı. Düzeltip yeniden kontrol et.</p>' : ''}`;
  el.innerHTML = `<div class="bar" role="progressbar" aria-label="İlerleme" aria-valuemin="0" aria-valuemax="${ses.ids.length}" aria-valuenow="${ses.i}"><i style="width:${100 * (ses.i + (ses.res ? 1 : 0)) / ses.ids.length}%"></i></div>${mid}
${ses.res ? `<div class="fb" role="status"><h3 class="${ses.res}">${ses.res === 'good' ? 'Doğru' : 'Doğrusu:'} <span lang="fi">${esc(w.w)}</span>, ${esc(w.tr)}${lvl(w.lv)}</h3>${w.k ? '' : eqHtml(w)}${w.ex ? `<p class="ex"><b lang="fi">${esc(w.ex)}</b><span>${esc(w.extr)}</span></p>` : ''}<div class="detacts"><button class="btn main" id="next" data-next>Sonraki</button>${sayBtn(w.w)}</div></div>` : ''}
<p style="margin-top:28px"><button class="lnk soft" data-quit>Alıştırmadan çık</button></p>`;
  if (!ses.res) $('#ans')?.focus();
}
const eqHint = w => w.k ? `<p style="margin-bottom:14px">${esc(w.w[0])} ile başlıyor, ${w.w.length} harfli</p>` : `<p style="margin-bottom:14px">${w.eq.map(s => s[2] === 's' ? `<b class="suf" lang="fi">${esc(s[0])}</b>` : esc(s[1])).join(' + ')}</p>`;

/* ---- ekler ---- */
function drawSufs() {
  const bySuf = new Map(); words.forEach(w => { const x = sufOf(w); if (x) bySuf.set(x.id, [...(bySuf.get(x.id) || []), w]); });
  const item = s => {
    const shown = new Set(s.eg.map(e => e[2])), own = (bySuf.get(s.id) || []).filter(w => !shown.has(w.w)).slice(0, 5);
    return `<li><b lang="fi">${esc(s.s)}</b><div><h3>${esc(s.tr)}</h3><p class="soft">${esc(s.k)} yapar. Türkçede en yakını: ${esc(s.like)}</p>
<ul class="egs">${s.eg.map(e => { const w = words.find(x => x.w === e[2]); return `<li><span lang="fi">${esc(e[0])}</span> ${esc(e[1])}<br>${w ? `<button class="lnk" data-word="${esc(w.id)}" lang="fi">${esc(e[2])}</button>` : `<b lang="fi">${esc(e[2])}</b>`} ${esc(e[3])}</li>`; }).join('')}</ul>
${own.length ? `<p class="more">Kütüphaneden: ${own.map(w => `<button class="lnk" data-word="${esc(w.id)}" title="${esc(w.tr)}" lang="fi">${esc(w.w)}</button>`).join(', ')}</p>` : ''}</div></li>`;
  };
  const gs = [...new Set(sufs.map(s => s.g))];
  $('#sufs').innerHTML = `<h2>Yeni kelime yapan ekler</h2><p>Fince de Türkçe gibi köke ek getirerek kelime türetir. Eklerin çoğu ünlü uyumuna göre iki biçimlidir: -ja ve -jä, tıpkı -cı ve -ci gibi. Türkçe karşılıklar birebir değildir, hatırlatma amaçlıdır.</p>${gs.map(g => `<h3 class="gh">${esc(g)}</h3><ul class="sufs">${sufs.filter(s => s.g === g).map(item).join('')}</ul>`).join('')}`;
}

/* ---- denenen görünümler ---- */
const SKINS = {};
const LOOKS = [
  ['', 'Şimdiki', ['#2438c9', '#e3e7ff', '#00758f', '#ffb830']],
  ['kutup', 'Kutup gecesi', ['#2e3440', '#88c0d0', '#b48ead', '#ebcb8b']],
  ['gul', 'Gül ve çam', ['#286983', '#faf4ed', '#b4637a', '#ea9d34']],
  ['kumsal', 'Kumsal', ['#264653', '#2a9d8f', '#e9c46a', '#e76f51']],
  ['cam', 'Çam ve hardal', ['#112f2c', '#fbe6a0', '#da525d', '#e2b540']],
  ['buzmoru', 'Buz ve menekşe', ['#bce4e5', '#6450a1', '#793327', '#62c6bf']],
  ['halka', 'Ağaç halkaları'], ['blok', 'Dev bloklar'], ['kapi', 'Buzdolabı kapısı'],
];
let look = '', mode = '';
try { look = localStorage.getItem('deneme-gorunum') || ''; mode = localStorage.getItem('deneme-tema') || ''; } catch {}
if (!LOOKS.some(l => l[0] === look)) look = '';
const skin = () => SKINS[look];
const isDark = () => (document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light')) === 'dark';
function drawBar() {
  const b = ([k, n, c]) => `<button data-look="${k}" aria-pressed="${k === look}">${c ? `<i style="background:linear-gradient(90deg,${c.map((x, i) => `${x} ${i * 25}% ${i * 25 + 25}%`).join(',')})"></i>` : ''}${n}</button>`;
  $('#bar').innerHTML = `<span>Renkler</span>${LOOKS.slice(0, 6).map(b).join('')}<span>Stiller</span>${LOOKS.slice(6).map(b).join('')}`;
  $('#mode').hidden = !!skin(); $('#mode').textContent = isDark() ? 'Açık tema' : 'Koyu tema';
}
function setLook(k) {
  look = k; document.documentElement.dataset.look = k; document.documentElement.classList.toggle('skin', !!skin());
  if (skin() && !open && (innerWidth > 899 || look !== 'halka')) open = '';
  try { localStorage.setItem('deneme-gorunum', k); } catch {}
  drawBar();
}

// Yazılıştaki her parçanın altına anlamı: kök, öteki kök ve düz parçalar sözlük biçimlerinden sırayla
function glossed(w) {
  const r = rootById.get(w.r), rest = w.eq.filter(e => e[2] === 'x' || e[2] === 'c');
  return w.segs.map(([t, k]) => {
    let g = '';
    if (k === 'r') g = r.tr.split(/[,;(]/)[0].trim();
    else if (k === 'x' || (k === 'c' && t.length > 2)) g = (rest.shift() || [])[1] || '';
    else if (k === 's') g = 'ek';
    return { t, k, g: g.split(/[,;(]/)[0].trim() };
  });
}
const first = () => family(cur)[0];
const rootActs = r => `<div class="acts"><button class="btn main" data-train="${esc(r.id)}">Bu aileyi çalış</button>${sayBtn(r.w, 'btn')}</div>`;

/* 1. Ağaç halkaları: ortada kök, her halka bir seviye */
const wob = (seed, a) => Math.sin(a * 3 + seed) * .5 + Math.sin(a * 5 + seed * 2.3) * .3 + Math.sin(a * 9 + seed * 4.1) * .2;
function ringPath(rx, ry, cy, seed, amp) {
  let d = '';
  for (let i = 0; i <= 90; i++) { const a = -Math.PI / 2 + Math.PI * i / 90, k = 1 + wob(seed, a) * amp; d += `${i ? 'L' : 'M'}${(Math.cos(a) * rx * k).toFixed(1)} ${(cy + Math.sin(a) * ry * k).toFixed(1)}`; }
  return d;
}
SKINS.halka = () => {
  const r = rootById.get(cur), all = family(cur), wide = innerWidth > 899;
  if (wide && !open) open = first().id;
  const box = $('#fam').clientWidth, W = wide ? box - 400 : box, rowH = wide ? 66 : 68;
  // En kolay kelimeler ortaya, zorlaştıkça yukarı ve aşağı
  const byLv = [...all].sort((a, b) => rankLv(a.lv) - rankLv(b.lv)), rows = [];
  byLv.forEach((w, i) => i % 2 ? rows.push(w) : rows.unshift(w));
  const n = rows.length, mid = (n - 1) / 2, used = LV.map((_, l) => Math.max(0, ...rows.map((w, i) => rankLv(w.lv) === l ? Math.abs(i - mid) * rowH : 0)));
  const step = wide ? 44 : 34; let ry = wide ? 190 : 70;
  const rings = LV.map((l, i) => { ry = Math.max(ry + step, used[i] * 1.13 + 40); return { l, ry, rx: wide ? 300 + i * Math.min(96, W * .085) : 50 + i * 27 }; });
  const H = Math.max(rings[3].ry * 2 + 40, wide ? 720 : 0), cy = H / 2;
  let faint = '';
  for (let k = .12, i = 0; k < 3.4; k += .055 + (i * 7 % 5) * .012, i++) faint += `<path d="${ringPath(rings[3].rx * k, rings[3].ry * k, cy, 2 + k * .8, .018)}" stroke-width="${(.8 + (i * 13 % 7) * .32).toFixed(1)}"/>`;
  const sel = wordById.get(open);
  const pith = `<div class="pith"><h2 lang="fi" style="--n:${r.w.length}">${esc(r.w)}</h2><p class="tr">${esc(r.tr)}</p>${rootActs(r)}</div>`;
  $('#fam').innerHTML = `<div class="log">${wide ? '' : pith}<div class="cut" style="height:${H}px">
<svg width="${W}" height="${H}" aria-hidden="true"><g class="faint">${faint}</g>${rings.map((g, i) => `<path class="ring" d="${ringPath(g.rx, g.ry, cy, 2 + (g.rx / rings[3].rx) * .8, .008)}"/><text x="${wide ? 26 : 6}" y="${(cy - g.ry * Math.sqrt(1 - ((wide ? 40 : 14) / g.rx) ** 2) - 5).toFixed(0)}">${g.l}</text>`).join('')}</svg>
${wide ? pith : ''}
<ol>${rows.map((w, i) => { const g = rings[rankLv(w.lv)], dy = (i - mid) * rowH, x = g.rx * Math.sqrt(Math.max(0, 1 - (dy / g.ry) ** 2)); return `<li style="top:${(cy + dy).toFixed(0)}px;left:${x.toFixed(0)}px;--fs:${Math.max(13, Math.min(wide ? 24 : 19, (W - x - 40) / w.w.length / .66)).toFixed(1)}px"><button data-open="${esc(w.id)}" aria-expanded="${w.id === open}"><b lang="fi">${w.segs.map(s => `<span class="${s[1]}">${esc(s[0])}</span>`).join('')}</b><i>${esc(w.tr)}</i></button></li>`; }).join('')}</ol></div>
${sel ? `<div class="bark"><h3 lang="fi">${esc(sel.w)}</h3><p class="tr">${esc(sel.tr)}</p>${detHtml(sel)}${wide ? '' : `<button class="btn" data-open="${esc(sel.id)}">Kapat</button>`}</div>` : wide ? '<div class="bark"></div>' : ''}</div>`;
};

/* 2. Dev bloklar: ekranı kelimenin kendisi böler */
function fitBlocks() {
  const el = $('.big .w'); if (!el) return;
  el.style.fontSize = '100px'; const need = el.scrollWidth, room = $('.big').clientWidth - (innerWidth > 899 ? 96 : 28);
  el.style.fontSize = Math.min(100 * room / need, innerHeight * .36, 300).toFixed(1) + 'px';
}
SKINS.blok = () => {
  const r = rootById.get(cur), all = family(cur); if (!wordById.get(open)) open = first().id;
  const i = Math.max(0, all.findIndex(w => w.id === open)), w = all[i], g = glossed(w);
  const strip = x => x.segs.map(s => `<span class="k-${s[1]}">${esc(s[0])}</span>`).join('');
  $('#fam').innerHTML = `<div class="big"><div class="lead k-${g[0].k}"></div><div class="w" lang="fi" aria-label="${esc(w.w)}">${g.map(p => `<span class="k-${p.k}">${esc(p.t)}<small lang="tr">${esc(p.g)}</small></span>`).join('')}</div><div class="tail k-${g[g.length - 1].k}"></div></div>
<div class="say"><p class="tr">${esc(w.tr)}${lvl(w.lv)}</p><div class="step"><button class="btn" data-go="-1"${i ? '' : ' disabled'}>Önceki</button><span>${i + 1} / ${all.length}</span><button class="btn main" data-go="1"${i < all.length - 1 ? '' : ' disabled'}>Sonraki</button></div></div>
${detHtml(w)}
<div class="wall"><div class="whead"><h2 lang="fi">${esc(r.w)}</h2><p>${esc(r.tr)}</p>${lvl(r.level)}${rootActs(r)}</div>
<ol>${all.map(x => `<li><button data-open="${esc(x.id)}" aria-current="${x === w}"><b lang="fi">${strip(x)}</b><i>${esc(x.tr)}${lvl(x.lv)}</i></button></li>`).join('')}</ol></div>`;
  fitBlocks(); document.fonts?.ready.then(fitBlocks);
};

/* 3. Buzdolabı kapısı: parçayı köke yapıştır, kelime oluşsun */
const made = new Set();
const tilt = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) % 997; return (h % 9 - 4) * .55; };
SKINS.kapi = () => {
  const r = rootById.get(cur), all = family(cur); if (!wordById.get(open)) open = first().id;
  const w = wordById.get(open); made.add(w.id);
  const got = all.filter(x => made.has(x.id));
  const piece = x => {
    const g = glossed(x), i = g.findIndex(p => p.k === 'r'), a = g.slice(0, i), b = g.slice(i + 1), join = p => p.map(q => esc(q.t)).join('');
    const mean = [...a, ...b].filter(p => p.g && p.g !== 'ek').map(p => p.g).join(' + ') || 'ek';
    return `<button data-open="${esc(x.id)}" aria-pressed="${x === w}" style="--t:${tilt(x.w)}deg"><b lang="fi">${a.length ? join(a) + '<u></u>' : ''}${b.length ? '<u></u>' + join(b) : ''}</b><small>${esc(mean)}</small></button>`;
  };
  $('#fam').innerHTML = `<div class="door"><div class="top"><h2 lang="fi" aria-label="${esc(r.w)}" style="--n:${r.w.length}">${[...r.w].map((c, i) => `<span class="m${(i * 2 + r.w.length) % 4}" style="--t:${((i * 37 + r.w.length * 11) % 13) - 6}deg">${esc(c)}</span>`).join('')}</h2><p class="tr">${esc(r.tr)}</p>${rootActs(r)}</div>
<div class="join"><div class="mag" lang="fi" aria-live="polite" style="--n:${w.w.length}">${glossed(w).map(p => `<span class="k-${p.k}">${esc(p.t)}</span>`).join('')}</div>
<div class="note"><p class="tr">${esc(w.tr)}${lvl(w.lv)}</p>${detHtml(w)}</div></div>
<div class="tray"><p>Bir parçaya dokun, <b lang="fi">${esc(r.w)}</b> ile birleşsin. Önce ne çıkacağını tahmin et.</p><div>${all.map(piece).join('')}</div></div>
<div class="list"><h3>Kurduğun kelimeler</h3><ul>${got.map(x => `<li><b lang="fi">${esc(x.w)}</b> ${esc(x.tr)}</li>`).join('')}</ul>${got.length < all.length ? `<button class="lnk" data-all>Kalan ${all.length - got.length} kelimeyi de göster</button>` : ''}</div></div>`;
};
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => skin() && document.body.dataset.v === 'aile' && drawFam(), 120); });

/* ---- gezinme ---- */
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
function route() {
  const h = location.hash.slice(1), v = h === 'alistirma' || h === 'ekler' || h === 'kokler' ? h : 'aile';
  document.body.dataset.v = v;
  if (v === 'aile') { const id = h.replace(/^kok-/, ''); const nu = rootById.has(id) ? id : cur || (rootById.has('jaa') ? 'jaa' : roots[0]?.id); if (nu !== cur) { cur = nu; kind = ''; if (wordById.get(open)?.r !== cur) open = ''; } }
  $('#lib').hidden = v === 'alistirma' || v === 'ekler'; $('#prac').hidden = v !== 'alistirma'; $('#sufs').hidden = v !== 'ekler';
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'alistirma') draw(); else if (v === 'ekler') drawSufs(); else { drawList(); drawFam(); const l = $('#list'), c = l.querySelector('[aria-current]'); if (c && (c.offsetTop - l.offsetTop < l.scrollTop || c.offsetTop - l.offsetTop + 60 > l.scrollTop + l.clientHeight)) l.scrollTop = c.offsetTop - l.offsetTop - 120; }
}
const top0 = () => scrollTo(0, 0);
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('look' in d) { setLook(d.look); if (look !== 'halka' && !skin()) open = ''; route(); top0(); document.querySelector(`[data-look="${look}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  else if (b.id === 'mode') { mode = isDark() ? 'light' : 'dark'; document.documentElement.dataset.theme = mode; try { localStorage.setItem('deneme-tema', mode); } catch {} drawBar(); }
  else if ('go' in d) { const a = family(cur), i = a.findIndex(w => w.id === open) + +d.go; if (a[i]) { open = a[i].id; drawFam(); document.querySelector(`[data-go="${d.go}"]:not(:disabled)`)?.focus({ preventScroll: true }); } }
  else if ('all' in d) { family(cur).forEach(w => made.add(w.id)); drawFam(); }
  else if ('open' in d && (look === 'blok' || look === 'kapi')) { open = d.open; drawFam(); (look === 'blok' ? $('.big') : $('.join')).scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); document.querySelector(`[data-open="${CSS.escape(open)}"]`)?.focus({ preventScroll: true }); }
  else if ('say' in d) say(d.say);
  else if ('root' in d) { open = ''; cur = ''; go('kok-' + d.root); top0(); }
  else if ('word' in d) { const w = wordById.get(d.word); open = w.id; cur = ''; go('kok-' + w.r); route(); document.querySelector('.det')?.parentNode.scrollIntoView({ block: 'center' }); }
  else if ('open' in d) { open = open === d.open ? '' : d.open; const id = d.open; drawFam(); document.querySelector(`[data-open="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
  else if ('kind' in d) { kind = d.kind; drawFam(); document.querySelector(`[data-kind="${kind}"]`)?.focus({ preventScroll: true }); }
  else if ('know' in d) { setProg(wordById.get(d.know).w, 5); drawFam(); }
  else if ('train' in d) { start(d.train); top0(); }
  else if ('pick' in d) answer(d.pick);
  else if ('next' in d) { ses.i++; if (ses.i < ses.ids.length) ask(); draw(); top0(); }
  else if ('seen' in d) { const id = ses.ids[ses.i]; ses.seen.push(id); ses.ids.splice(ses.i, 1); ses.ids.push(id); ask(); draw(); }
  else if ('hint' in d) { ses.val = $('#ans').value; ses.hint = true; draw(); }
  else if ('key' in d) { const i = $('#ans'), p = i.selectionStart; i.setRangeText(d.key, p, i.selectionEnd, 'end'); i.focus(); }
  else if ('quit' in d) { ses = null; draw(); top0(); }
});
addEventListener('keydown', e => { if (look === 'blok' && document.body.dataset.v === 'aile' && !/INPUT|SELECT/.test(e.target.tagName) && /^Arrow(Left|Right)$/.test(e.key)) document.querySelector(`[data-go="${e.key === 'ArrowLeft' ? -1 : 1}"]`)?.click(); });
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'typed') answer($('#ans').value); });
$('#q').addEventListener('input', () => { const v = document.body.dataset.v; if (v !== 'aile' && v !== 'kokler') { cur ||= roots[0].id; } if (v !== 'kokler' && (v !== 'aile' || innerWidth < 900 || skin())) go('kokler'); else drawList(); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') $('#list button')?.click(); });
['#fTheme', '#fLevel'].forEach(s => $(s).addEventListener('change', drawList));
addEventListener('hashchange', route);

async function boot(kept) {
  try {
    const get = f => fetch('data/' + f + '.json').then(r => { if (!r.ok) throw Error(f + ' ' + r.status); return r.json(); });
    [roots, words, sufs, meta] = await Promise.all(['roots', 'words', 'suffixes', 'meta'].map(get));
  } catch (e) { console.error(e); $('#list').innerHTML = '<p>Kelime listesi yüklenemedi. Sayfayı yenile.</p>'; return; }
  roots.forEach(r => { rootById.set(r.id, r); rootByWord.set(r.w, r); byRoot.set(r.id, []); });
  words = words.filter(w => byRoot.has(w.r)); words.forEach(w => { wordById.set(w.id, w); byRoot.get(w.r).push(w); });
  items = [...roots.map(r => ({ id: 'k-' + r.id, r: r.id, w: r.w, tr: r.tr, segs: [[r.w, 'r']], eq: [[r.w, r.tr, 'r']], ex: r.ex, extr: r.extr, lv: r.level, k: 1 })), ...words]; items.forEach(w => wordById.set(w.id, w));
  const fill = (s, k) => { const v = [...new Set(roots.map(r => r[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr')); $(s).hidden = v.length < 2; $(s).insertAdjacentHTML('beforeend', v.map(x => `<option value="${esc(x)}">${esc(x[0].toLocaleUpperCase('tr') + x.slice(1))}</option>`).join('')); };
  fill('#fTheme', 'theme'); fill('#fLevel', 'level'); $('#filters').hidden = $('#fTheme').hidden && $('#fLevel').hidden;
  $('#foot').textContent = meta.note || '';
  if (kept?.q) $('#q').value = kept.q;
  if (kept?.ses?.ids?.every(i => wordById.has(i))) ses = kept.ses;
  open = kept?.open || '';
  if (mode) document.documentElement.dataset.theme = mode;
  if (kept?.look !== undefined) look = kept.look;
  setLook(look); route();
  $('#bar [aria-pressed=true]').scrollIntoView({ inline: 'center', block: 'nearest' });
  try { speechSynthesis.onvoiceschanged = () => { if (!ses) route(); }; } catch {}
  window.claude?.use?.('tts').then(t => { tts = t; if (t && !ses) route(); }, () => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => { if (ses && $('#ans') && !ses.res) ses.val = $('#ans').value; return { q: $('#q').value, ses, open, look }; });
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
