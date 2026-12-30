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
let cur = '', open = '', ses = null;

/* ---- ilerleme: önce tarayıcıda, varsa hesapta ---- */
const KEY = 'fince-ilerleme';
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
    const far = snap.docs.map(d => d.data().look).find(okLook);
    if (far && far.t > look.t) setLook({ ...far }); else if (look.t > (far?.t || 0)) saveLook();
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
const eqHtml = w => `<div class="eq" lang="fi">${w.eq.map(s => `<span class="${s[2] === 's' ? 'suf' : s[2] === 'c' ? '' : s[2]}">${esc(s[0])}<small lang="tr">${esc(s[1])}</small></span>`).join('<span>+</span>')}</div>`;
function detHtml(w) {
  const par = wordById.get(w.p), suf = sufOf(w);
  const links = [...new Set(w.eq.map(s => s[2] === 'x' && rootById.get(s[3])))].filter(Boolean);
  return `<div class="det">${eqHtml(w)}
<p class="soft">${w.t === 'b' ? 'Birleşik kelime' : 'Ekle türeyen kelime'}${w.pos ? ', ' + esc(w.pos) : ''}${w.lv ? `, ${esc(w.lv)} seviyesi` : ''}${w.lit ? `. Kelime kelime: ${esc(w.lit)}` : ''}${par ? `. <span lang="fi">${esc(par.w)}</span> (${esc(par.tr)}) kelimesinden` : ''}.</p>
${suf ? `<p><b class="suf" lang="fi">${esc(suf.s)}</b> ${esc(suf.tr)}</p>` : ''}
${w.c ? `<p class="warn">Bu satır henüz doğrulanmadı${w.c === true ? '' : ': ' + esc(w.c)}.</p>` : ''}
<div class="detacts">${sayBtn(w.w)}${links.map(r => `<button class="lnk" data-root="${esc(r.id)}"><span lang="fi">${esc(r.w)}</span> ailesine git</button>`).join('')}${status(w) !== 'öğrenildi' ? `<button class="lnk" data-know="${esc(w.id)}">Bunu biliyorum</button>` : ''}</div></div>`;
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

/* ---- temalar: buzdolabının renkleri ---- */
const THEMES = [['buz', 'Buz mavisi', '#8ccbd3'], ['pembe', 'Pembe', '#f8b6ba'], ['tereyagi', 'Tereyağı', '#fdc97c'], ['nane', 'Nane', '#96d1aa'], ['portakal', 'Portakal', '#f8835b'], ['celik', 'Çelik', '#b6bfc1'], ['gece', 'Gece yeşili', '#004f46']];
const TEMA = 'fince-tema';
let look = { k: 'buz', t: 0 };
const okLook = v => v && THEMES.some(x => x[0] === v.k);
try { const v = JSON.parse(localStorage.getItem(TEMA)); if (okLook(v)) look = v; } catch {}
function paint() {
  document.documentElement.dataset.pal = look.k;
  document.querySelectorAll('[data-tema]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tema === look.k));
}
function setLook(v, mine) {
  look = v; paint();
  try { localStorage.setItem(TEMA, JSON.stringify(v)); } catch {}
  if (mine) saveLook();
}
function saveLook() { if (cloud && look.t) cloud.db.doc(cloud.base + '/tema').set({ look: { ...look } }).catch(e => console.warn('tema hesaba yazılamadı', e)); }
$('#temalar').innerHTML = THEMES.map(([k, n, d]) => `<button data-tema="${k}" aria-pressed="false" aria-label="${n}" title="${n}" style="--d:${d}"></button>`).join('');
paint();

/* ---- palet mıknatısı: kapıda boş bulduğu yere yapışır ---- */
const mag = $('#tema'), magBtn = $('#temaBtn'), YER = 'fince-palet';
let want = null, at = { x: 0, y: 0 }, drag = null, slid = false; // want: kişinin bıraktığı yer, x sayfa genişliğine oranla
try { const v = JSON.parse(localStorage.getItem(YER)); if (v && v.x >= 0 && v.x <= 1 && v.y >= 0) want = v; } catch {}
const magSize = () => magBtn.offsetWidth;
const room = () => ({ w: document.documentElement.clientWidth - magSize() - 4, h: Math.max(document.body.scrollHeight, innerHeight) - magSize() - 4 });
function place(x, y) { at = { x, y }; mag.style.transform = `translate(${x}px,${y}px)`; }
function busy() {
  const out = [], add = r => { if (r.width && r.height) out.push([r.left + scrollX, r.top + scrollY, r.right + scrollX, r.bottom + scrollY]); };
  const BOX = 'button,input,select,nav a,footer,.top .tr,.mag,.note,.fb,.sufs>li,.bar,.ask';
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: n => {
    if (n.nodeType === 3) return n.data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
    if (n === mag || n.hidden || /^(SCRIPT|STYLE)$/.test(n.tagName)) return NodeFilter.FILTER_REJECT;
    if (n.matches(BOX)) { add(n.getBoundingClientRect()); return NodeFilter.FILTER_REJECT; }
    return NodeFilter.FILTER_SKIP;
  } });
  const g = document.createRange();
  while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); [...g.getClientRects()].forEach(add); }
  return out;
}
function settle(from) {
  if (drag?.on) return;
  const m = room(), s = magSize(), gap = 3, all = busy();
  const fit = (x, y) => x >= 4 && y >= 4 && x <= m.w && y <= m.h && !all.some(r => x < r[2] + gap && x + s > r[0] - gap && y < r[3] + gap && y + s > r[1] - gap);
  const p = from || (want ? { x: want.x * m.w, y: want.y } : innerWidth < 900 ? { x: m.w, y: 6 } : { x: m.w - 20, y: innerHeight - s - 24 });
  const x0 = Math.min(Math.max(p.x, 4), m.w), y0 = Math.min(Math.max(p.y, 4), m.h);
  if (fit(x0, y0)) return place(x0, y0);
  for (let d = 8; d < 1600; d += 8) for (let i = 0, n = Math.ceil(d / 5) + 8; i < n; i++) { const a = i / n * 2 * Math.PI, x = x0 + Math.cos(a) * d, y = y0 + Math.sin(a) * d; if (fit(x, y)) return place(x, y); }
  place(x0, y0);
}
const drop = () => { settle(at); want = { x: Math.min(1, at.x / Math.max(1, room().w)), y: at.y }; try { localStorage.setItem(YER, JSON.stringify(want)); } catch {} };
let settling = 0, homing = false;
const later = home => { homing = homing || home || !slid; slid = slid || roots.length > 0; cancelAnimationFrame(settling); settling = requestAnimationFrame(() => { settle(homing ? null : at); homing = false; if (roots.length) setTimeout(() => mag.classList.add('still'), 400); }); };
magBtn.addEventListener('pointerdown', e => { if (e.button) return; drag = { id: e.pointerId, dx: e.pageX - at.x, dy: e.pageY - at.y, x: e.clientX, y: e.clientY, on: false }; magBtn.setPointerCapture(e.pointerId); });
magBtn.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.on = true; menu(false); mag.classList.add('lift'); }
  const m = room(); place(Math.min(Math.max(e.pageX - drag.dx, 4), m.w), Math.min(Math.max(e.pageY - drag.dy, 4), m.h));
});
let dragged = false;
const release = () => { if (!drag) return; dragged = drag.on; drag = null; mag.classList.remove('lift'); if (dragged) { drop(); setTimeout(() => { dragged = false; }, 50); } };
magBtn.addEventListener('pointerup', release); magBtn.addEventListener('pointercancel', release);
magBtn.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!d) return;
  e.preventDefault(); menu(false); const m = room(), all = busy(), s = magSize();
  // o yöndeki ilk boş yere atlar
  for (let k = 24, x, y; x = at.x + d[0] * k, y = at.y + d[1] * k, x >= 4 && y >= 4 && x <= m.w && y <= m.h; k += 12) if (!all.some(r => x < r[2] + 3 && x + s > r[0] - 3 && y < r[3] + 3 && y + s > r[1] - 3)) { place(x, y); drop(); mag.scrollIntoView({ block: 'nearest' }); break; }
});
function menu(on) {
  const el = $('#temalar'); el.hidden = !on; magBtn.setAttribute('aria-expanded', on); if (!on) return;
  const w = el.offsetWidth, s = magSize(), max = document.documentElement.clientWidth - w - 8;
  el.style.left = Math.min(Math.max(at.x + s / 2 - w / 2, 8), max) - at.x + 'px';
  const below = at.y + s + 8, up = at.y - el.offsetHeight - 8;
  el.style.top = (below + el.offsetHeight < scrollY + innerHeight || up < scrollY ? below : up) - at.y + 'px';
}
document.addEventListener('pointerdown', e => { if (!e.target.closest('#tema')) menu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#temalar').hidden) { menu(false); magBtn.focus(); } });
mag.addEventListener('focusout', e => { if (e.relatedTarget && !e.relatedTarget.closest('#tema')) menu(false); });
const watch = new MutationObserver(() => later());
['#lib', '#prac', '#sufs', '#cum'].forEach(q => watch.observe($(q), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }));
addEventListener('hashchange', () => later(true)); let magW = innerWidth; addEventListener('resize', () => { if (innerWidth === magW && matchMedia('(pointer:coarse)').matches) return; magW = innerWidth; menu(false); later(true); });
document.fonts?.ready.then(() => later(true));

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

/* Buzdolabı kapısı: parçayı köke yapıştır, kelime oluşsun */
const made = new Set();
const tilt = s => { let h = 7; for (const c of s) h = (h * 31 + c.codePointAt(0)) % 997; return (h % 9 - 4) * .55; };
function drawFam() {
  const r = rootById.get(cur); if (!r) return;
  const all = family(cur); if (!wordById.get(open)) open = first().id;
  const w = wordById.get(open); made.add(w.id);
  const got = all.filter(x => made.has(x.id));
  const piece = x => {
    const g = glossed(x), i = g.findIndex(p => p.k === 'r'), a = g.slice(0, i), b = g.slice(i + 1), join = p => p.map(q => esc(q.t)).join('');
    const mean = [...a, ...b].filter(p => p.g && p.g !== 'ek').map(p => p.g).join(' + ') || 'ek';
    return `<button data-open="${esc(x.id)}" aria-pressed="${x === w}" style="--t:${tilt(x.w)}deg"><b lang="fi">${a.length ? join(a) + '<u></u>' : ''}${b.length ? '<u></u>' + join(b) : ''}</b><small>${esc(mean)}</small>${lvl(x.lv)}${status(x) ? `<em>${status(x)}</em>` : ''}</button>`;
  };
  $('#fam').innerHTML = `<div class="door"><div class="top"><h2 lang="fi" aria-label="${esc(r.w)}" style="--n:${r.w.length}">${[...r.w].map((c, i) => `<span class="m${(i + r.w.length) % 4}" style="--t:${((i * 37 + r.w.length * 11) % 13) - 6}deg">${esc(c)}</span>`).join('')}</h2><p class="tr">${esc(r.tr)}${lvl(r.level)}</p>${rootActs(r)}</div>${r.note ? `<div class="about"><p>${esc(r.note)}</p></div>` : ''}
<div class="join"><div class="mag" lang="fi" aria-live="polite" style="--n:${w.w.length}">${glossed(w).map(p => `<span class="k-${p.k}">${esc(p.t)}</span>`).join('')}</div>
<div class="note"><p class="tr">${esc(w.tr)}${lvl(w.lv)}</p>${detHtml(w)}</div></div>
<div class="tray"><p>Bir parçaya dokun, <b lang="fi">${esc(r.w)}</b> ile birleşsin. Önce ne çıkacağını tahmin et.</p><div>${all.map(piece).join('')}</div></div>
<div class="list"><h3>Kurduğun kelimeler</h3><ul>${got.map(x => `<li><b lang="fi">${esc(x.w)}</b> ${esc(x.tr)}</li>`).join('')}</ul>${got.length < all.length ? `<button class="lnk" data-all>Kalan ${all.length - got.length} kelimeyi de göster</button>` : ''}</div></div>`;
};
// Telefonda kaydırınca adres çubuğu yalnızca yüksekliği değiştirir; o zaman yeniden çizmek parçaları oynatır
let rz = 0, famW = innerWidth; addEventListener('resize', () => { if (innerWidth === famW) return; famW = innerWidth; clearTimeout(rz); rz = setTimeout(() => roots.length && document.body.dataset.v === 'aile' && drawFam(), 120); });

/* ---- cümleler: her cümle kapıya dizilmiş mıknatıslar ---- */
let cum = null, cumN = 40, cumY = 0; // cumY: bir kelimeye gidilirken kalınan yer
const cumW = new Map(); // yazılış -> sitedeki kelime
async function loadCum() {
  const raw = await fetch('data/cumleler.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
  const by = new Map(raw.map(c => [c.w, c])), had = new Set(); cum = [];
  roots.forEach(r => [wordById.get('k-' + r.id), ...family(r.id)].forEach(w => { if (!cumW.has(w.w)) cumW.set(w.w, w); const c = by.get(w.w); if (c && !had.has(w.w)) { had.add(w.w); cum.push({ ...c, x: w, r, f: [w.w, w.tr, c.s, c.t].map(fold) }); } }));
}
// Kutucuk yalnızca sitede olan kelimeye konur ve o kelimeyi açar: c.k = [kaçıncı parça, sitedeki kelime, bu cümlenin kelimesi mi]
const go2 = w => w.k ? `data-root="${esc(w.r)}"` : `data-word="${esc(w.id)}"`;
const tiles = c => {
  const at = new Map(c.k.map(k => [k[0], k]));
  return c.s.split(/\s+/).map((t, i) => {
    const k = at.get(i), w = k && cumW.get(k[1]); if (!w) return `<span>${esc(t)}</span>`;
    const [, a, m, z] = t.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u);
    return `<span>${esc(a)}<button${k[2] ? ' class="on"' : ''} ${go2(w)} title="${esc(w.w)}: ${esc(w.tr)}">${esc(m)}</button>${esc(z)}</span>`;
  }).join(' ');
};
async function drawCum() {
  const el = $('#cum');
  if (!cum) { el.innerHTML = '<h2>Cümleler</h2><p>Cümleler yükleniyor…</p>'; try { await loadCum(); } catch (e) { console.error(e); el.innerHTML = '<h2>Cümleler</h2><p>Cümleler yüklenemedi. Sayfayı yenile.</p>'; return; } if (document.body.dataset.v !== 'cumleler') return; }
  if (!$('#cumList')) {
    const opt = (k, a) => a.map(v => `<option value="${esc(v)}">${esc(v[0].toLocaleUpperCase('tr') + v.slice(1))}</option>`).join('');
    el.innerHTML = `<h2>Cümleler</h2><p>Kutucuktaki kelimeler sitede var, dokununca ailesi açılır. Renkli kutucuk, altta yazan kelimenin cümledeki hâli.</p>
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
    return `${head}<article><p class="tiles" lang="fi">${tiles(c)}</p><p class="ctr">${esc(c.t)}</p><div class="cw"><button class="lnk" ${go2(c.x)}><b lang="fi">${esc(c.w)}</b> ${esc(c.x.tr)}</button>${lvl(c.x.lv)}${sayBtn(c.s)}</div></article>`;
  }).join('') + (hits.length > cumN ? `<button class="btn main" data-cum>Daha fazla göster</button>` : '');
}

/* ---- gezinme ---- */
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };
function route() {
  const h = location.hash.slice(1), v = h === 'alistirma' || h === 'ekler' || h === 'kokler' || h === 'cumleler' ? h : 'aile';
  document.body.dataset.v = v;
  if (v === 'aile') { const id = h.replace(/^kok-/, ''); const nu = rootById.has(id) ? id : cur || (rootById.has('jaa') ? 'jaa' : roots[0]?.id); if (nu !== cur) { cur = nu; if (wordById.get(open)?.r !== cur) open = ''; } }
  $('#lib').hidden = v === 'alistirma' || v === 'ekler' || v === 'cumleler'; $('#cum').hidden = v !== 'cumleler'; $('#prac').hidden = v !== 'alistirma'; $('#sufs').hidden = v !== 'ekler';
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (v === 'alistirma') draw(); else if (v === 'ekler') drawSufs(); else if (v === 'cumleler') { drawCum(); if (cumY) { const y = cumY; cumY = 0; scrollTo(0, y); requestAnimationFrame(() => scrollTo(0, y)); } } else { drawList(); drawFam(); const l = $('#list'), c = l.querySelector('[aria-current]'); if (c && (c.offsetTop - l.offsetTop < l.scrollTop || c.offsetTop - l.offsetTop + 60 > l.scrollTop + l.clientHeight)) l.scrollTop = c.offsetTop - l.offsetTop - 120; }
}
const top0 = () => scrollTo(0, 0);
document.addEventListener('click', e => {
  if (e.target.closest('nav a')) cumY = 0;
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (b.closest('#cumList') && ('word' in d || 'root' in d)) cumY = scrollY;
  if (b.id === 'temaBtn') { if (!dragged) menu($('#temalar').hidden); }
  else if ('tema' in d) setLook({ k: d.tema, t: Date.now() }, true);
  else if ('all' in d) { family(cur).forEach(w => made.add(w.id)); drawFam(); }
  else if ('open' in d) { open = d.open; drawFam(); $('.join').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); document.querySelector(`.tray [data-open="${CSS.escape(open)}"]`)?.focus({ preventScroll: true }); }
  else if ('cum' in d) { const n = cumN; cumN += 40; drawCum(); document.querySelectorAll('#cumList article')[n]?.querySelector('button').focus({ preventScroll: true }); }
  else if ('say' in d) say(d.say);
  else if ('root' in d) { open = ''; cur = ''; go('kok-' + d.root); top0(); }
  else if ('word' in d) { const w = wordById.get(d.word); open = w.id; cur = ''; go('kok-' + w.r); route(); document.querySelector('.det')?.parentNode.scrollIntoView({ block: 'center' }); }
  else if ('know' in d) { setProg(wordById.get(d.know).w, 5); drawFam(); }
  else if ('train' in d) { start(d.train); top0(); }
  else if ('pick' in d) answer(d.pick);
  else if ('next' in d) { ses.i++; if (ses.i < ses.ids.length) ask(); draw(); top0(); }
  else if ('seen' in d) { const id = ses.ids[ses.i]; ses.seen.push(id); ses.ids.splice(ses.i, 1); ses.ids.push(id); ask(); draw(); }
  else if ('hint' in d) { ses.val = $('#ans').value; ses.hint = true; draw(); }
  else if ('key' in d) { const i = $('#ans'), p = i.selectionStart; i.setRangeText(d.key, p, i.selectionEnd, 'end'); i.focus(); }
  else if ('quit' in d) { ses = null; draw(); top0(); }
});
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'typed') answer($('#ans').value); });
$('#q').addEventListener('input', () => { const v = document.body.dataset.v; if (v === 'cumleler') { cumN = 40; drawCum(); return; } if (v !== 'aile' && v !== 'kokler') { cur ||= roots[0].id; } if (v !== 'kokler') go('kokler'); else drawList(); });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter' && document.body.dataset.v !== 'cumleler') $('#list button')?.click(); });
['#fTheme', '#fLevel'].forEach(s => $(s).addEventListener('change', drawList));
addEventListener('hashchange', route);

// Arama kutusunda, yazının sağında Türkçesi olan kelime sayısı; dar kutuda yazı kısalır
function hint() {
  if (!roots.length) return;
  const q = $('#q'), s = getComputedStyle(q), c = document.createElement('canvas').getContext('2d'); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  const n = `(${new Set(items.filter(w => w.tr).map(w => w.w)).size.toLocaleString('tr')} kelime)`, w = q.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - 8;
  const all = ['Fince ya da Türkçe ara: jaa, buz… ', 'Fince ya da Türkçe ara ', 'Fince, Türkçe ara ', 'Kelime ara '].map(t => t + n);
  q.placeholder = all.find(t => c.measureText(t).width <= w) || all[3];
}
addEventListener('resize', hint); document.fonts?.ready.then(hint);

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
  hint();
  $('#foot').textContent = meta.note || '';
  if (kept?.q) $('#q').value = kept.q;
  if (kept?.ses?.ids?.every(i => wordById.has(i))) ses = kept.ses;
  open = kept?.open || '';
  route(); linkCloud();
  try { speechSynthesis.onvoiceschanged = () => { if (!ses) route(); }; } catch {}
  window.claude?.use?.('tts').then(t => { tts = t; if (t && !ses) route(); }, () => {});
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => { if (ses && $('#ans') && !ses.res) ses.val = $('#ans').value; return { q: $('#q').value, ses, open }; });
if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
