'use strict';
/* TestCrafter — arayüz */
{
const $ = id => document.getElementById(id);
const vp = $('viewport'), pagesCrop = $('pagesCrop'), pagesLayout = $('pagesLayout');
const CSS_PT = 96 / 72, CSS_MM = 96 / 25.4;
const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

/* ---------------- Simgeler ---------------- */
const IC = {
  select: '<svg viewBox="0 0 20 20"><path d="M5 3l10 6.2-4.6 1.1L13 16l-2 1-2.6-5.6L5 14.5z"/></svg>',
  crop: '<svg viewBox="0 0 20 20"><path d="M6 2v12h12M2 6h12v12"/></svg>',
  magic: '<svg viewBox="0 0 20 20"><path d="M3 17l9-9m-1.5-1.5 3 3M14 2.5v2.5m-1.25-1.25h2.5M17 6.5v2m-1-1h2M9 2v2m-1-1h2"/></svg>',
  erase: '<svg viewBox="0 0 20 20"><path d="M8.5 16.5 3.6 11.6a1.4 1.4 0 0 1 0-2L10.2 3a1.4 1.4 0 0 1 2 0l4.8 4.8a1.4 1.4 0 0 1 0 2l-6.7 6.7M8.5 16.5H17M6 9l5 5"/></svg>',
  hand: '<svg viewBox="0 0 20 20"><path d="M7 10V4.5a1.2 1.2 0 0 1 2.4 0V9m0-5.5a1.2 1.2 0 0 1 2.4 0V9m0-4a1.2 1.2 0 0 1 2.4 0v4.5m0-2.5a1.2 1.2 0 0 1 2.4 0V12a6 6 0 0 1-6 6h-.4a6 6 0 0 1-4.6-2.3L3 12.6a1.3 1.3 0 0 1 2-1.6L7 13"/></svg>',
  zoom: '<svg viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5"/><path d="M12.5 12.5 17 17M6.5 8.5h4m-2-2v4"/></svg>',
  layout: '<svg viewBox="0 0 20 20"><rect x="4" y="2.5" width="12" height="15" rx="1"/><path d="M10 6v9M6.5 6h1.5m4 0h1.5M6.5 9h1.5m4 0h1.5"/></svg>',
};
const TOOLS = [
  { id: 'select', key: 'v', name: 'Seçim / Taşı', crop: 1 },
  { id: 'crop', key: 'm', name: 'Soru Kırp', crop: 1 },
  { id: 'magic', key: 'w', name: 'Sihirli Seçim', crop: 1 },
  { id: 'erase', key: 'e', name: 'Silgi (beyazla kapat)', crop: 1 },
  null,
  { id: 'hand', key: 'h', name: 'El', crop: 0 },
  { id: 'zoom', key: 'z', name: 'Yakınlaştır', crop: 0 },
];

/* ---------------- Bildirim, modal ---------------- */
function toast(msg, kind = '', ms = 2600) {
  const t = document.createElement('div');
  t.className = 'tst ' + kind; t.textContent = msg;
  $('toast').appendChild(t);
  setTimeout(() => t.remove(), ms);
  status(msg);
}
function status(msg) { $('stMsg').textContent = msg; }

function modal(title, bodyHTML, buttons) {
  return new Promise(res => {
    const m = $('modal');
    m.innerHTML = `<h2>${esc(title)}</h2><div class="mb">${bodyHTML}</div><div class="mf">${
      buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
    $('modalWrap').hidden = false;
    const close = v => { $('modalWrap').hidden = true; document.removeEventListener('keydown', onKey, true); res(v); };
    const onKey = e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(null); }
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.stopPropagation(); e.preventDefault(); const p = buttons.findIndex(b => /primary|danger/.test(b.cls || '')); if (p >= 0) close(buttons[p].value ?? p); }
    };
    document.addEventListener('keydown', onKey, true);
    m.querySelectorAll('.mf button').forEach(b => b.onclick = () => { const bt = buttons[+b.dataset.i]; close(bt.value ?? +b.dataset.i); });
    setTimeout(() => (m.querySelector('.mb input') || m.querySelector('.btn.primary,.btn.danger'))?.focus(), 30);
  });
}
const confirmBox = (title, msg, ok = 'Tamam', danger) =>
  modal(title, `<div>${esc(msg)}</div>`, [{ label: 'İptal', value: false }, { label: ok, cls: danger ? 'danger' : 'primary', value: true }]);

/* ---------------- Menüler ---------------- */
const MENUS = [
  { label: 'Dosya', items: () => [
    { l: 'PDF Aç…', k: 'Ctrl+O', f: () => $('fileIn').click() },
    { l: 'Proje Aç…', f: () => $('projIn').click() },
    { l: 'Projeyi Kaydet', k: 'Ctrl+S', f: saveProject, d: !S.docs.length },
    '-',
    { l: 'PDF Olarak Dışa Aktar…', k: 'Ctrl+E', f: exportDialog, d: !S.questions.length },
    { l: 'Yazdır…', k: 'Ctrl+P', f: doPrint, d: !S.questions.length },
    '-',
    { l: 'Etkin Belgeyi Kapat', k: 'Ctrl+W', f: () => S.active && closeDoc(S.active), d: !S.active },
  ] },
  { label: 'Düzen', items: () => [
    { l: 'Geri Al', k: 'Ctrl+Z', f: doUndo, d: !canUndo() },
    { l: 'Yinele', k: 'Ctrl+Shift+Z', f: doRedo, d: !canRedo() },
    '-',
    { l: 'Seçili Soruyu Sil', k: 'Del', f: delSel, d: !S.sel },
    { l: 'Seçili Soruyu Yukarı Taşı', k: '[', f: () => moveSel(-1), d: !S.sel },
    { l: 'Seçili Soruyu Aşağı Taşı', k: ']', f: () => moveSel(1), d: !S.sel },
    '-',
    { l: 'Soruları Kaynak Sırasına Diz', f: sortQuestions, d: S.questions.length < 2 },
    { l: 'Soruları Karıştır', f: shuffleQuestions, d: S.questions.length < 2 },
    { l: 'Tüm Soruları Temizle…', f: clearAll, d: !S.questions.length },
  ] },
  { label: 'Soru', items: () => [
    { l: 'Bu Sayfadaki Soruları Algıla', k: 'Ctrl+D', f: () => detect(false), d: !S.active },
    { l: 'Tüm Sayfalardaki Soruları Algıla', k: 'Ctrl+Shift+D', f: () => detect(true), d: !S.active },
    '-',
    { l: 'Cevap Anahtarını PDF\'ten Oku', k: 'Ctrl+K', f: importKey, d: !S.questions.length },
    { l: 'Tüm Cevapları Temizle', f: () => { S.questions.forEach(q => q.answer = ''); changed(); }, d: !S.questions.length },
  ] },
  { label: 'Görünüm', items: () => [
    { l: 'Yakınlaştır', k: 'Ctrl++', f: () => zoomBy(1.25) },
    { l: 'Uzaklaştır', k: 'Ctrl+−', f: () => zoomBy(0.8) },
    { l: 'Ekrana Sığdır', k: 'Ctrl+0', f: fitZoom },
    { l: 'Gerçek Boyut (%100)', k: 'Ctrl+1', f: () => setZoom(1) },
    '-',
    { l: 'Kırp Çalışma Alanı', k: 'F1', f: () => setWS('crop'), d: !S.docs.length },
    { l: 'Düzen Çalışma Alanı', k: 'F2', f: () => setWS('layout') },
    { l: 'Panelleri Göster/Gizle', k: 'Tab', f: () => document.body.classList.toggle('nodock') },
  ] },
  { label: 'Yardım', items: () => [
    { l: 'Klavye Kısayolları', k: '?', f: showKeys },
    { l: 'TestCrafter Hakkında', f: () => modal('TestCrafter', '<div>PDF\'ten soru kırpma ve test oluşturma aracı. Tüm işlemler tarayıcınızda yapılır, dosyalarınız hiçbir yere yüklenmez.</div>', [{ label: 'Kapat', cls: 'primary' }]) },
  ] },
];
let openMenu = null;
function renderMenus() {
  $('menus').innerHTML = MENUS.map((m, i) => `<button data-m="${i}">${m.label}</button>`).join('');
}
function showMenu(i) {
  const layer = $('menuLayer');
  layer.innerHTML = '';
  document.querySelectorAll('#menus>button').forEach(b => b.classList.toggle('open', +b.dataset.m === i));
  openMenu = i;
  if (i === null) return;
  const btn = document.querySelector(`#menus>button[data-m="${i}"]`), r = btn.getBoundingClientRect();
  const items = MENUS[i].items();
  const dd = document.createElement('div');
  dd.className = 'dd'; dd.style.left = r.left + 'px'; dd.style.top = r.bottom + 'px';
  dd.innerHTML = items.map((it, j) => it === '-' ? '<hr>' :
    `<button data-j="${j}" ${it.d ? 'disabled' : ''}><span>${esc(it.l)}</span>${it.k ? `<kbd>${esc(it.k)}</kbd>` : ''}</button>`).join('');
  dd.addEventListener('click', e => {
    const b = e.target.closest('button[data-j]'); if (!b) return;
    showMenu(null); items[+b.dataset.j].f();
  });
  layer.appendChild(dd);
}
$('menus').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  showMenu(openMenu === +b.dataset.m ? null : +b.dataset.m);
});
$('menus').addEventListener('mouseover', e => {
  const b = e.target.closest('button');
  if (b && openMenu !== null && openMenu !== +b.dataset.m) showMenu(+b.dataset.m);
});
document.addEventListener('pointerdown', e => {
  if (openMenu !== null && !e.target.closest('.dd') && !e.target.closest('#menus')) showMenu(null);
}, true);

/* ---------------- Araç çubuğu ---------------- */
function renderToolbar() {
  const inLayout = S.ws === 'layout';
  $('toolbar').innerHTML = TOOLS.map(t => t ? `<button class="tool ${S.tool === t.id ? 'on' : ''}" data-t="${t.id}" title="${t.name} (${t.key.toUpperCase()})" ${inLayout && t.crop && t.id !== 'select' ? 'disabled' : ''}>${IC[t.id]}</button>` : '<div class="tsep"></div>').join('') +
    `<label class="fg" title="Vurgu rengi — testteki başlık, çerçeve ve çizgilerin rengi" style="background:${esc(S.settings.accent)}"><input type="color" id="fgColor" value="${esc(S.settings.accent)}"></label>`;
  $('toolIcon').innerHTML = IC[S.tool];
  vp.dataset.tool = S.tool;
}
$('toolbar').addEventListener('click', e => { const b = e.target.closest('.tool'); if (b) setTool(b.dataset.t); });
$('toolbar').addEventListener('input', e => { if (e.target.id === 'fgColor') setAccent(e.target.value, false); });
$('toolbar').addEventListener('change', e => { if (e.target.id === 'fgColor') { setAccent(e.target.value); } });

function setTool(t) {
  if (S.ws === 'layout' && ['crop', 'magic', 'erase'].includes(t)) return;
  S.tool = t; renderToolbar(); renderOpts();
}

/* ---------------- Seçenekler çubuğu ---------------- */
function renderOpts() {
  const o = S.opts, t = S.tool, q = qById(S.sel);
  let h = '';
  if (S.ws === 'layout' && !['hand', 'zoom'].includes(t)) {
    h = `<span class="hint">Test düzeni · ${S._pages ? S._pages.length : 0} sayfa · ${S.questions.length} soru</span><span class="sep"></span>
      <button class="btn" data-a="fit">Ekrana sığdır</button><button class="btn" data-a="z100">%100</button>
      <span class="sep"></span><span class="hint">Soruya tıklayıp seçin, çift tıklayarak kaynağına gidin.</span>`;
  } else if (t === 'select') {
    h = q ? `<span>Soru ${qNum(q)}</span><span class="hint">${esc(docById(q.docId)?.name || '')} · sayfa ${q.page + 1}</span><span class="sep"></span>
      <button class="btn" data-a="up">Yukarı</button><button class="btn" data-a="down">Aşağı</button><button class="btn" data-a="del">Sil</button>`
      : '<span class="hint">Bir kırpma kutusuna tıklayıp taşıyın; tutamaçlardan boyutlandırın.</span>';
  } else if (t === 'crop') {
    h = `<label><input type="checkbox" data-o="autoTrim" ${o.autoTrim ? 'checked' : ''}>Kenarları otomatik kırp</label>
      <label><input type="checkbox" data-o="hideNums" ${o.hideNums ? 'checked' : ''}>Orijinal soru no'yu gizle</label>
      <label>Dolgu <input type="number" data-o="pad" min="0" max="30" value="${o.pad}"> pt</label>
      <span class="sep"></span><span class="hint">Soruyu sürükleyerek çerçeveleyin.</span>`;
  } else if (t === 'magic') {
    h = `<label>Tolerans <input type="range" data-o="tol" min="4" max="40" value="${o.tol}"><b id="tolV">${o.tol}</b></label>
      <span class="sep"></span><button class="btn" data-a="detect">Bu sayfayı algıla</button><button class="btn" data-a="detectAll">Tüm sayfaları algıla</button>
      <span class="sep"></span><span class="hint">Soruya tıklayın: içerik bloğu otomatik seçilir.</span>`;
  } else if (t === 'erase') {
    h = `<span class="hint">Kırpılan soruda görünmesin istediğiniz alanı (filigran, logo, not) sürükleyerek beyazla kapatın.</span>
      <span class="sep"></span><button class="btn" data-a="clrMasks">Bu belgedeki silgileri temizle</button>`;
  } else {
    h = `<button class="btn" data-a="zout">−</button><span id="optZ">${Math.round(curZoom() * 100)}%</span><button class="btn" data-a="zin">+</button>
      <span class="sep"></span><button class="btn" data-a="fit">Ekrana sığdır</button><button class="btn" data-a="z100">%100</button>
      <span class="sep"></span><span class="hint">${t === 'zoom' ? 'Tıkla: yakınlaştır · Alt+tıkla: uzaklaştır' : 'Sürükleyerek gezin · Boşluk tuşunu basılı tutarak her araçta kullanılabilir'}</span>`;
  }
  $('opts').innerHTML = h;
}
$('opts').addEventListener('click', e => {
  const a = e.target.closest('[data-a]')?.dataset.a;
  const acts = {
    up: () => moveSel(-1), down: () => moveSel(1), del: delSel, detect: () => detect(false), detectAll: () => detect(true),
    fit: fitZoom, z100: () => setZoom(1), zin: () => zoomBy(1.25), zout: () => zoomBy(0.8), clrMasks: clearMasks,
  };
  acts[a] && acts[a]();
});
$('opts').addEventListener('input', e => {
  const k = e.target.dataset.o; if (!k) return;
  if (k === 'tol') { S.opts.tol = +e.target.value; $('tolV').textContent = S.opts.tol; }
});
$('opts').addEventListener('change', e => {
  const k = e.target.dataset.o; if (!k) return;
  if (e.target.type === 'checkbox') S.opts[k] = e.target.checked;
  else S.opts[k] = clamp(+e.target.value || 0, +e.target.min, +e.target.max);
  if (k !== 'tol') { S.questions.forEach(ensureImg); refresh(); }
});

/* ---------------- Sekmeler ---------------- */
function renderTabs() {
  $('tabs').innerHTML = S.docs.map(d =>
    `<div class="tab ${S.ws === 'crop' && S.active === d.id ? 'on' : ''}" data-doc="${d.id}" title="${esc(d.name)}">${esc(d.name)} @ ${Math.round(S.zoom * 100)}%<span class="x" data-close="${d.id}" title="Kapat">×</span></div>`).join('') +
    `<div class="tab lay ${S.ws === 'layout' ? 'on' : ''}" data-lay="1">${IC.layout}Test düzeni${S._pages ? ' · ' + S._pages.length + ' sayfa' : ''}</div>`;
  document.querySelectorAll('#wsSwitch button').forEach(b => b.classList.toggle('on', b.dataset.ws === S.ws));
  $('docTitle').textContent = S.ws === 'layout' ? 'Test düzeni — ' + (S.settings.title || 'Adsız') : (activeDoc()?.name || 'TestCrafter');
}
$('tabs').addEventListener('click', e => {
  const c = e.target.closest('[data-close]');
  if (c) { closeDoc(c.dataset.close); return; }
  const t = e.target.closest('.tab'); if (!t) return;
  if (t.dataset.lay) setWS('layout');
  else { S.active = t.dataset.doc; setWS('crop', true); }
});
$('wsSwitch').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setWS(b.dataset.ws); });

function setWS(ws, rebuild) {
  if (ws === 'crop' && !S.docs.length) { toast('Önce bir PDF açın.'); return; }
  const changedWs = S.ws !== ws;
  S.ws = ws;
  if (ws === 'layout' && ['crop', 'magic', 'erase'].includes(S.tool)) S.tool = 'select';
  if (ws === 'crop' && changedWs && S.tool === 'select' && !S.questions.length) S.tool = 'crop';
  if (ws === 'crop' && (rebuild || changedWs)) buildCropPages();
  pagesCrop.style.display = ws === 'crop' ? '' : 'none';
  pagesLayout.style.display = ws === 'layout' ? '' : 'none';
  renderAll();
  if (ws === 'layout') { renderLayout(); if (changedWs && !S._fitL) { S._fitL = 1; fitZoom(); } }
  if (rebuild || changedWs) vp.scrollTop = ws === 'layout' ? 0 : vp.scrollTop;
}

/* ---------------- Kırp çalışma alanı: sayfalar ---------------- */
let io;
function buildCropPages() {
  pagesCrop.innerHTML = '';
  io && io.disconnect();
  const doc = activeDoc();
  if (!doc) return;
  io = new IntersectionObserver(ents => ents.forEach(en => { en.target._vis = en.isIntersecting; if (en.isIntersecting) renderPageEl(en.target); }),
    { root: vp, rootMargin: '600px' });
  doc.pages.forEach((p, n) => {
    const el = document.createElement('div');
    el.className = 'page'; el.dataset.n = n;
    el.innerHTML = `<div class="lbl">Sayfa ${n + 1}</div><canvas></canvas><div class="ov"></div>`;
    pagesCrop.appendChild(el);
    io.observe(el);
  });
  applyZoom();
  renderOverlays();
}
function applyZoom() {
  const doc = activeDoc(); if (!doc) return;
  const z = S.zoom * CSS_PT;
  pagesCrop.querySelectorAll('.page').forEach(el => {
    const p = doc.pages[+el.dataset.n];
    el.style.width = p.w * z + 'px'; el.style.height = p.h * z + 'px';
  });
  clearTimeout(applyZoom.t);
  applyZoom.t = setTimeout(() => pagesCrop.querySelectorAll('.page').forEach(el => el._vis && renderPageEl(el)), 140);
}
async function renderPageEl(el) {
  const doc = activeDoc(); if (!doc) return;
  const target = Math.min(S.zoom * CSS_PT * dpr(), 4);
  if (Math.abs((el._sc || 0) - target) < 0.01) return;
  if (el._busy) { el._want = true; return; }
  el._busy = true;
  try {
    const p = await doc.pdf.getPage(+el.dataset.n + 1);
    const v = p.getViewport({ scale: target });
    const c = document.createElement('canvas');
    c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await p.render({ canvasContext: ctx, viewport: v }).promise;
    if (activeDoc() === doc && el.isConnected) { el.querySelector('canvas').replaceWith(c); el._sc = target; }
  } catch (e) { console.error(e); }
  el._busy = false;
  if (el._want) { el._want = false; renderPageEl(el); }
}

const pct = (v, t) => (v / t * 100) + '%';
function boxStyle(r, P) { return `left:${pct(r.x, P.w)};top:${pct(r.y, P.h)};width:${pct(r.w, P.w)};height:${pct(r.h, P.h)}`; }
function renderOverlays() {
  const doc = activeDoc(); if (!doc || S.ws !== 'crop') return;
  pagesCrop.querySelectorAll('.page').forEach(el => {
    const n = +el.dataset.n, P = doc.pages[n];
    const qs = S.questions.filter(q => q.docId === doc.id && q.page === n);
    const ms = S.masks.filter(m => m.docId === doc.id && m.page === n);
    el.querySelector('.ov').innerHTML =
      ms.map(m => `<div class="mask" data-mid="${m.id}" style="${boxStyle(m, P)}"><b class="mx" data-mid="${m.id}" title="Silgiyi kaldır">×</b></div>`).join('') +
      qs.map(q => `<div class="box ${q.id === S.sel ? 'sel' : ''}" data-id="${q.id}" style="${boxStyle(q, P)}"><span class="badge">${qNum(q)}${q.answer ? `<i>${q.answer}</i>` : ''}</span>${
        q.id === S.sel ? ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].map(h => `<i class="h h-${h}" data-h="${h}"></i>`).join('') : ''}</div>`).join('');
  });
}

function toPt(e, el, P) {
  const r = el.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * P.w, y: (e.clientY - r.top) / r.height * P.h };
}
function drag(e, move, up) {
  e.preventDefault();
  const mv = ev => move(ev);
  const u = ev => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', u); up && up(ev); };
  window.addEventListener('pointermove', mv);
  window.addEventListener('pointerup', u);
}
function flash(el, r, P) {
  const f = document.createElement('div');
  f.className = 'flash'; f.setAttribute('style', boxStyle(r, P));
  el.querySelector('.ov').appendChild(f);
  setTimeout(() => f.remove(), 700);
}

let spaceHand = false;
function startPan(e) {
  const sx = e.clientX, sy = e.clientY, l = vp.scrollLeft, t = vp.scrollTop;
  vp.classList.add('panning');
  drag(e, ev => { vp.scrollLeft = l - (ev.clientX - sx); vp.scrollTop = t - (ev.clientY - sy); }, () => vp.classList.remove('panning'));
}

pagesCrop.addEventListener('pointerdown', async e => {
  if (e.button === 1 || S.tool === 'hand' || spaceHand) return startPan(e);
  if (e.button !== 0) return;
  const el = e.target.closest('.page'); if (!el) return;
  const doc = activeDoc(), n = +el.dataset.n, P = doc.pages[n];
  const pt = toPt(e, el, P), t = S.tool;

  if (t === 'zoom') { zoomBy(e.altKey ? 0.8 : 1.25, e.clientX, e.clientY); return; }
  const mx = e.target.closest('.mx');
  if (mx) { S.masks = S.masks.filter(m => m.id !== mx.dataset.mid); S.questions.forEach(ensureImg); changed(); return; }

  const hEl = e.target.closest('.h'), boxEl = e.target.closest('.box');
  if (hEl && (t === 'select' || t === 'crop')) return startResize(e, el, P, qById(S.sel), hEl.dataset.h);
  if (t === 'select') {
    if (boxEl) { select(boxEl.dataset.id); startMove(e, el, P, qById(boxEl.dataset.id)); }
    else select(null);
    return;
  }
  if (t === 'magic') {
    status('Analiz ediliyor…');
    const r = await magicRect(doc, n, pt);
    if (!r) { toast('Bu noktada içerik bulunamadı.'); return; }
    const ex = S.questions.find(q => q.docId === doc.id && q.page === n && overlap(q, r) > 0.8);
    if (ex) { select(ex.id); toast('Bu soru zaten kırpılmış.'); return; }
    const q = await addQuestion(doc, n, r, { trim: false });
    S.sel = q.id; flash(el, r, P); changed(); status(`Soru ${qNum(q)} eklendi`);
    return;
  }
  if (t === 'crop' || t === 'erase') {
    const rb = document.createElement('div');
    rb.className = 'rubber' + (t === 'erase' ? ' er' : '');
    el.querySelector('.ov').appendChild(rb);
    let r = { x: pt.x, y: pt.y, w: 0, h: 0 };
    drag(e, ev => {
      const p2 = toPt(ev, el, P);
      const x2 = clamp(p2.x, 0, P.w), y2 = clamp(p2.y, 0, P.h);
      r = { x: Math.min(pt.x, x2), y: Math.min(pt.y, y2), w: Math.abs(x2 - pt.x), h: Math.abs(y2 - pt.y) };
      rb.setAttribute('style', boxStyle(r, P));
      $('stPos').textContent = `G ${Math.round(r.w)} × Y ${Math.round(r.h)} pt`;
    }, async () => {
      rb.remove();
      if (r.w < 6 || r.h < 6) { if (boxEl) select(boxEl.dataset.id); else if (t === 'crop') select(null); return; }
      if (t === 'erase') {
        S.masks.push({ id: uid('m'), docId: doc.id, page: n, ...r });
        S.questions.forEach(ensureImg); changed(); status('Silgi alanı eklendi');
      } else {
        const q = await addQuestion(doc, n, r);
        S.sel = q.id; changed(); status(`Soru ${qNum(q)} eklendi`);
      }
    });
  }
});

function startMove(e, el, P, q) {
  const p0 = toPt(e, el, P), o = { x: q.x, y: q.y };
  const box = el.querySelector(`.box[data-id="${q.id}"]`);
  let moved = false;
  drag(e, ev => {
    const p = toPt(ev, el, P);
    q.x = clamp(o.x + p.x - p0.x, 0, P.w - q.w); q.y = clamp(o.y + p.y - p0.y, 0, P.h - q.h);
    moved = true;
    box && box.setAttribute('style', boxStyle(q, P));
  }, () => { if (moved) { ensureImg(q); changed(); } });
}
function startResize(e, el, P, q, h) {
  if (!q) return;
  const o = { ...q };
  const box = el.querySelector(`.box[data-id="${q.id}"]`);
  drag(e, ev => {
    const p = toPt(ev, el, P);
    let x0 = o.x, y0 = o.y, x1 = o.x + o.w, y1 = o.y + o.h;
    if (h.includes('w')) x0 = clamp(Math.min(p.x, x1 - 10), 0, P.w);
    if (h.includes('e')) x1 = clamp(Math.max(p.x, x0 + 10), 0, P.w);
    if (h.includes('n')) y0 = clamp(Math.min(p.y, y1 - 10), 0, P.h);
    if (h.includes('s')) y1 = clamp(Math.max(p.y, y0 + 10), 0, P.h);
    Object.assign(q, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    box && box.setAttribute('style', boxStyle(q, P));
    $('stPos').textContent = `G ${Math.round(q.w)} × Y ${Math.round(q.h)} pt`;
  }, () => { ensureImg(q); changed(); });
}

pagesCrop.addEventListener('pointermove', e => {
  const el = e.target.closest('.page'); if (!el || !activeDoc()) return;
  const n = +el.dataset.n, P = activeDoc().pages[n], p = toPt(e, el, P);
  $('stPos').textContent = `X ${Math.round(p.x)}  Y ${Math.round(p.y)} pt`;
  $('stPage').textContent = `Sayfa ${n + 1}/${activeDoc().pages.length}`;
});

/* ---------------- Düzen çalışma alanı ---------------- */
let layoutQueued = false;
function scheduleLayout() {
  if (layoutQueued) return;
  layoutQueued = true;
  requestAnimationFrame(() => { layoutQueued = false; if (S.ws === 'layout') renderLayout(); else S._pages = testLayout(); renderTabs(); updateStatus(); });
}
function renderLayout() {
  const pages = S._pages = testLayout();
  const empty = !S.questions.length;
  $('emptyLayout').hidden = !empty || S.ws !== 'layout';
  if (empty) { pagesLayout.innerHTML = ''; updateStatus(); return; }
  const cw = A4.w * CSS_MM * S.zoomL, ch = A4.h * CSS_MM * S.zoomL;
  while (pagesLayout.children.length > pages.length) pagesLayout.lastChild.remove();
  while (pagesLayout.children.length < pages.length) {
    const el = document.createElement('div');
    el.className = 'page'; el.innerHTML = '<div class="lbl"></div><canvas></canvas>';
    pagesLayout.appendChild(el);
  }
  pages.forEach((pg, i) => {
    const el = pagesLayout.children[i], c = el.querySelector('canvas');
    el.dataset.i = i;
    el.style.width = cw + 'px'; el.style.height = ch + 'px';
    el.querySelector('.lbl').textContent = `Sayfa ${i + 1} / ${pages.length}`;
    const W = Math.round(cw * dpr()), H = Math.round(ch * dpr());
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    drawTestPage(c.getContext('2d'), pg, i, W / A4.w, { sel: S.sel });
  });
  updateStatus();
  renderOpts();
}
function layoutHit(e) {
  const el = e.target.closest('.page'); if (!el || !S._pages) return null;
  const r = el.getBoundingClientRect();
  const mx = (e.clientX - r.left) / r.width * A4.w, my = (e.clientY - r.top) / r.height * A4.h;
  return hitTest(S._pages[+el.dataset.i], mx, my);
}
pagesLayout.addEventListener('pointerdown', e => {
  if (e.button === 1 || S.tool === 'hand' || spaceHand) return startPan(e);
  if (S.tool === 'zoom') { zoomBy(e.altKey ? 0.8 : 1.25, e.clientX, e.clientY); return; }
  const it = layoutHit(e);
  select(it ? it.q.id : null);
});
pagesLayout.addEventListener('dblclick', e => { const it = layoutHit(e); if (it) goToSource(it.q); });
pagesLayout.addEventListener('pointermove', e => {
  const el = e.target.closest('.page'); if (!el) return;
  const r = el.getBoundingClientRect();
  $('stPos').textContent = `X ${Math.round((e.clientX - r.left) / r.width * A4.w)}  Y ${Math.round((e.clientY - r.top) / r.height * A4.h)} mm`;
  $('stPage').textContent = `Sayfa ${+el.dataset.i + 1}/${S._pages.length}`;
});

function goToSource(q) {
  S.active = q.docId; S.sel = q.id;
  setWS('crop', true);
  requestAnimationFrame(() => scrollToQ(q));
}
function scrollToQ(q) {
  if (S.ws === 'crop') {
    if (q.docId !== S.active) { S.active = q.docId; buildCropPages(); renderTabs(); renderThumbs(); }
    const el = pagesCrop.querySelector(`.page[data-n="${q.page}"]`); if (!el) return;
    const P = activeDoc().pages[q.page], pr = el.getBoundingClientRect(), vr = vp.getBoundingClientRect();
    const by = pr.top + q.y / P.h * pr.height, bh = q.h / P.h * pr.height;
    if (by < vr.top + 20 || by + bh > vr.bottom - 20) vp.scrollTop += by - vr.top - 60;
  } else {
    const pi = (S._pages || []).findIndex(pg => pg.items.some(it => it.q === q));
    const el = pagesLayout.children[pi]; if (!el) return;
    const it = S._pages[pi].items.find(x => x.q === q);
    const pr = el.getBoundingClientRect(), vr = vp.getBoundingClientRect();
    const by = pr.top + it.y / A4.h * pr.height;
    if (by < vr.top + 20 || by > vr.bottom - 80) vp.scrollTop += by - vr.top - 60;
  }
}

/* ---------------- Yakınlaştırma ---------------- */
const curZoom = () => S.ws === 'layout' ? S.zoomL : S.zoom;
function setZoom(z, cx, cy) {
  z = clamp(z, 0.1, 8);
  const r = vp.getBoundingClientRect();
  cx = cx ?? r.left + r.width / 2; cy = cy ?? r.top + r.height / 2;
  const ox = vp.scrollLeft + cx - r.left, oy = vp.scrollTop + cy - r.top;
  const f = z / curZoom();
  if (S.ws === 'layout') { S.zoomL = z; renderLayout(); } else { S.zoom = z; applyZoom(); }
  vp.scrollLeft = ox * f - (cx - r.left); vp.scrollTop = oy * f - (cy - r.top);
  updateStatus(); renderTabs();
  const oz = $('optZ'); if (oz) oz.textContent = Math.round(z * 100) + '%';
}
const zoomBy = (f, cx, cy) => setZoom(curZoom() * f, cx, cy);
function fitZoom() {
  const avail = vp.clientWidth - 90, availH = vp.clientHeight - 90;
  if (S.ws === 'layout') setZoom(Math.min(avail / (A4.w * CSS_MM), 1.6));
  else {
    const d = activeDoc(); if (!d) return;
    const mw = Math.max(...d.pages.map(p => p.w));
    setZoom(Math.min(avail / (mw * CSS_PT), Math.max(availH / (d.pages[0].h * CSS_PT), avail / (mw * CSS_PT) * 0.6), 2));
  }
}
vp.addEventListener('wheel', e => {
  if (!(e.ctrlKey || e.metaKey) || !(S.docs.length || S.questions.length)) return;
  e.preventDefault();
  zoomBy(e.deltaY < 0 ? 1.1 : 1 / 1.1, e.clientX, e.clientY);
}, { passive: false });

/* ---------------- Paneller ---------------- */
document.querySelectorAll('.ptabs').forEach(tb => tb.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  tb.parentElement.querySelectorAll('.pbody').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.p));
  if (b.dataset.p === 'thumbs') renderThumbs();
}));

function renderQList() {
  const L = $('qlist');
  $('qcount').textContent = S.questions.length + ' soru';
  if (!S.questions.length) {
    L.innerHTML = `<div class="qempty">Henüz soru yok.<br>Soru Kırp (M) ile çerçeveleyin, Sihirli Seçim (W) ile tıklayın ya da <b>Soru › Soruları Algıla</b> komutunu kullanın.</div>`;
    return;
  }
  L.innerHTML = S.questions.map((q, i) => {
    const e = imgOf(q), d = docById(q.docId);
    return `<div class="qrow ${q.id === S.sel ? 'sel' : ''}" draggable="true" data-id="${q.id}">
      <span class="qn">${S.settings.startNum + i}</span>
      ${e ? `<img class="qth" src="${e.thumb}" alt="">` : '<span class="qth"></span>'}
      <div class="qmeta"><b>Soru ${S.settings.startNum + i}${q.brk ? (q.brk === 'page' ? ' · ⤓ sayfa' : ' · ⤓ sütun') : ''}</b><small>${esc(d ? d.name : '?')} · s.${q.page + 1}${q.srcNum != null ? ' · orj. ' + q.srcNum : ''}</small></div>
      <button class="ans ${q.answer ? '' : 'empty'}" data-ans="${q.id}" title="Cevap (tıklayarak değiştir · 1–5 tuşları)">${q.answer || '–'}</button>
    </div>`;
  }).join('');
}
let dragId = null;
$('qlist').addEventListener('click', e => {
  const a = e.target.closest('[data-ans]');
  if (a) {
    const q = qById(a.dataset.ans), L = LETTERS.slice(0, S.settings.choices);
    q.answer = L[(L.indexOf(q.answer) + 2) % (L.length + 1) - 1] || '';
    S.sel = q.id; changed(); return;
  }
  const r = e.target.closest('.qrow'); if (!r) return;
  select(r.dataset.id); scrollToQ(qById(r.dataset.id));
});
$('qlist').addEventListener('dblclick', e => { const r = e.target.closest('.qrow'); if (r && !e.target.closest('[data-ans]')) goToSource(qById(r.dataset.id)); });
$('qlist').addEventListener('dragstart', e => { const r = e.target.closest('.qrow'); if (!r) return; dragId = r.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); });
$('qlist').addEventListener('dragover', e => {
  if (!dragId) return;
  e.preventDefault();
  const r = e.target.closest('.qrow');
  document.querySelectorAll('.qrow').forEach(x => x.classList.remove('over-top', 'over-bot'));
  if (r) { const b = r.getBoundingClientRect(); r.classList.add(e.clientY < b.top + b.height / 2 ? 'over-top' : 'over-bot'); }
});
$('qlist').addEventListener('drop', e => {
  if (!dragId) return;
  e.preventDefault();
  const r = e.target.closest('.qrow');
  const q = qById(dragId);
  if (r && r.dataset.id !== dragId) {
    const b = r.getBoundingClientRect(), after = e.clientY > b.top + b.height / 2;
    S.questions.splice(qIndex(dragId), 1);
    S.questions.splice(qIndex(r.dataset.id) + (after ? 1 : 0), 0, q);
    S.sel = q.id; changed();
  }
  dragId = null;
});
$('qlist').addEventListener('dragend', () => { dragId = null; document.querySelectorAll('.qrow').forEach(x => x.classList.remove('over-top', 'over-bot')); });
$('qSort').onclick = sortQuestions;
$('qShuffle').onclick = shuffleQuestions;
$('qKey').onclick = importKey;
$('qDel').onclick = delSel;

function renderProps() {
  const q = qById(S.sel), P = $('props');
  if (!q) { P.innerHTML = '<div class="props"><div class="none">Bir soru seçin.<br>Seçili sorunun cevabını, ölçeğini ve yerleşimini buradan ayarlayabilirsiniz.</div></div>'; return; }
  const e = imgOf(q), d = docById(q.docId), L = LETTERS.slice(0, S.settings.choices);
  P.innerHTML = `<div class="props">
    <div class="big">${e ? `<img src="${e.thumb}" alt="">` : ''}</div>
    <div class="row"><span>Cevap</span><div class="seg ansseg">${['', ...L].map(a => `<button data-pa="${a}" class="${q.answer === a ? 'on' : ''}">${a || '–'}</button>`).join('')}</div></div>
    <div class="row"><span>Ölçek</span><div class="scale"><input type="range" id="pScale" min="40" max="150" step="5" value="${Math.round((q.scale || 1) * 100)}"><b id="pScaleV">${Math.round((q.scale || 1) * 100)}%</b></div></div>
    <div class="row"><span>Yerleşim</span><select id="pBrk"><option value="">Normal akış</option><option value="col" ${q.brk === 'col' ? 'selected' : ''}>Yeni sütunda başlat</option><option value="page" ${q.brk === 'page' ? 'selected' : ''}>Yeni sayfada başlat</option></select></div>
    <div class="src"><b>${esc(d ? d.name : '?')}</b> · sayfa ${q.page + 1}${q.srcNum != null ? ' · orijinal no ' + q.srcNum : ''}<br>${e ? `${(e.wPt * PT2MM).toFixed(1)} × ${(e.hPt * PT2MM).toFixed(1)} mm` : ''}</div>
    <div class="xywh">${['x', 'y', 'w', 'h'].map((k, i) => `<label>${['X', 'Y', 'G', 'Y'][i]} (pt)<input type="number" data-px="${k}" value="${Math.round(q[k])}"></label>`).join('')}</div>
    <div class="acts"><button class="btn" id="pGo">Kaynağa git</button><button class="btn" id="pDel">Sil</button></div>
  </div>`;
}
$('props').addEventListener('click', e => {
  const q = qById(S.sel); if (!q) return;
  const a = e.target.closest('[data-pa]');
  if (a) { q.answer = a.dataset.pa; changed(); }
  if (e.target.id === 'pGo') goToSource(q);
  if (e.target.id === 'pDel') delSel();
});
$('props').addEventListener('input', e => {
  if (e.target.id === 'pScale') { const q = qById(S.sel); q.scale = +e.target.value / 100; $('pScaleV').textContent = e.target.value + '%'; scheduleLayout(); }
});
$('props').addEventListener('change', e => {
  const q = qById(S.sel); if (!q) return;
  if (e.target.id === 'pScale') changed();
  if (e.target.id === 'pBrk') { q.brk = e.target.value; changed(); }
  const k = e.target.dataset.px;
  if (k) {
    const P = docById(q.docId).pages[q.page];
    q[k] = Math.max(k === 'w' || k === 'h' ? 10 : 0, +e.target.value || 0);
    Object.assign(q, clipRect(q, P));
    ensureImg(q); changed();
  }
});

/* Sayfa küçük resimleri */
const thumbCache = new Map();
function renderThumbs() {
  const doc = activeDoc(), T = $('thumbs');
  if (!doc) { T.innerHTML = '<div class="qempty" style="grid-column:1/-1">Açık belge yok.</div>'; return; }
  T.innerHTML = doc.pages.map((p, n) => {
    const c = S.questions.filter(q => q.docId === doc.id && q.page === n).length;
    return `<div class="th" data-n="${n}"><div class="ti" style="aspect-ratio:${p.w}/${p.h}">${c ? `<span class="cnt">${c}</span>` : ''}</div>Sayfa ${n + 1}</div>`;
  }).join('');
  T.querySelectorAll('.th').forEach(async el => {
    const n = +el.dataset.n, k = doc.id + '|' + n;
    if (!thumbCache.has(k)) {
      thumbCache.set(k, (async () => {
        const p = await doc.pdf.getPage(n + 1);
        const v = p.getViewport({ scale: 260 / p.getViewport({ scale: 1 }).width });
        const c = document.createElement('canvas'); c.width = v.width; c.height = v.height;
        await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise;
        return c.toDataURL('image/png');
      })());
    }
    const src = await thumbCache.get(k);
    const img = new Image(); img.src = src; img.style.cssText = 'width:100%;height:100%;display:block';
    el.querySelector('.ti').prepend(img);
  });
}
$('thumbs').addEventListener('click', e => {
  const t = e.target.closest('.th'); if (!t) return;
  if (S.ws !== 'crop') setWS('crop');
  pagesCrop.querySelector(`.page[data-n="${t.dataset.n}"]`)?.scrollIntoView({ block: 'start' });
  vp.scrollTop -= 30;
});

/* Test ayarları */
const SWATCHES = ['#f5821f', '#e53935', '#d81b60', '#1e88e5', '#00897b', '#43a047', '#5e35b1', '#333333'];
function syncSettingsUI() {
  const st = S.settings;
  if (document.activeElement !== $('setTitle')) $('setTitle').value = st.title;
  if (document.activeElement !== $('setSub')) $('setSub').value = st.subtitle;
  $('setGap').value = st.gap; $('setStart').value = st.startNum;
  $('setKey').checked = st.answerKey; $('setKeyCol').checked = st.keyNewCol; $('setKeyCol').disabled = !st.answerKey;
  $('setNums').checked = st.pageNums;
  const seg = (id, v) => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
  seg('setCols', st.cols); seg('setPer', st.perCol); seg('setCh', st.choices);
  $('setGap').disabled = st.perCol > 0;
  $('setSw').innerHTML = SWATCHES.map(c => `<button data-c="${c}" style="background:${c}" class="${c.toLowerCase() === st.accent.toLowerCase() ? 'on' : ''}" title="${c}"></button>`).join('') +
    `<label title="Özel renk"><input type="color" id="setColor" value="${esc(st.accent)}"></label>`;
}
function setAccent(c, doCommit = true) {
  S.settings.accent = c;
  if (doCommit) { changed(); } else { scheduleLayout(); const fg = document.querySelector('.fg'); if (fg) fg.style.background = c; }
}
let titleT;
$('setTitle').addEventListener('input', e => { S.settings.title = e.target.value; scheduleLayout(); clearTimeout(titleT); titleT = setTimeout(commit, 600); });
$('setSub').addEventListener('input', e => { S.settings.subtitle = e.target.value; scheduleLayout(); clearTimeout(titleT); titleT = setTimeout(commit, 600); });
$('setGap').addEventListener('change', e => { S.settings.gap = clamp(+e.target.value || 0, 0, 60); changed(); });
$('setStart').addEventListener('change', e => { S.settings.startNum = clamp(Math.round(+e.target.value) || 1, 1, 999); changed(); });
$('setKey').addEventListener('change', e => { S.settings.answerKey = e.target.checked; changed(); });
$('setKeyCol').addEventListener('change', e => { S.settings.keyNewCol = e.target.checked; changed(); });
$('setNums').addEventListener('change', e => { S.settings.pageNums = e.target.checked; changed(); });
[['setCols', 'cols'], ['setPer', 'perCol'], ['setCh', 'choices']].forEach(([id, k]) => $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  S.settings[k] = +b.dataset.v;
  if (k === 'choices') S.questions.forEach(q => { if (q.answer === 'E' && S.settings.choices === 4) q.answer = ''; });
  changed();
}));
$('setSw').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) setAccent(b.dataset.c); });
$('setSw').addEventListener('input', e => { if (e.target.id === 'setColor') setAccent(e.target.value, false); });
$('setSw').addEventListener('change', e => { if (e.target.id === 'setColor') setAccent(e.target.value); });

/* ---------------- Durum ---------------- */
function updateStatus() {
  $('stZoom').textContent = Math.round(curZoom() * 100) + '%';
  const pc = S._pages ? S._pages.length : 0;
  const ans = S.questions.filter(q => q.answer).length;
  $('stCount').textContent = `${S.questions.length} soru · ${ans} cevaplı · test ${pc} sayfa`;
}

/* ---------------- Genel yenileme ---------------- */
function renderAll() {
  const has = S.docs.length > 0;
  $('welcome').style.display = has || S.ws === 'layout' ? 'none' : '';
  $('emptyLayout').hidden = !(S.ws === 'layout' && !S.questions.length);
  renderToolbar(); renderOpts(); renderTabs(); renderOverlays(); renderQList(); renderProps(); syncSettingsUI(); updateStatus();
  $('btnExport').disabled = !S.questions.length;
}
function refresh() {
  renderOverlays(); renderQList(); renderProps(); renderOpts(); syncSettingsUI();
  $('btnExport').disabled = !S.questions.length;
  if ($('p-thumbs').classList.contains('on')) updateThumbCounts();
  scheduleLayout(); updateStatus();
}
function updateThumbCounts() {
  const doc = activeDoc(); if (!doc) return;
  document.querySelectorAll('#thumbs .th').forEach(el => {
    const n = +el.dataset.n, c = S.questions.filter(q => q.docId === doc.id && q.page === n).length;
    let b = el.querySelector('.cnt');
    if (!c) { b && b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'cnt'; el.querySelector('.ti').appendChild(b); }
    b.textContent = c;
  });
}
function changed() { commit(); refresh(); }
let readyT;
onImgReady = () => { clearTimeout(readyT); readyT = setTimeout(() => { renderQList(); renderProps(); scheduleLayout(); }, 30); };

function select(id) {
  if (S.sel === id) return;
  S.sel = id;
  renderOverlays(); renderQList(); renderProps(); renderOpts();
  if (S.ws === 'layout') scheduleLayout();
  const row = document.querySelector(`.qrow[data-id="${id}"]`);
  row && row.scrollIntoView({ block: 'nearest' });
}

/* ---------------- Komutlar ---------------- */
function doUndo() { if (undo()) { refresh(); status('Geri alındı'); } }
function doRedo() { if (redo()) { refresh(); status('Yinelendi'); } }
function delSel() {
  const i = qIndex(S.sel); if (i < 0) return;
  S.questions.splice(i, 1);
  S.sel = S.questions[Math.min(i, S.questions.length - 1)]?.id || null;
  changed(); status('Soru silindi · Ctrl+Z ile geri alabilirsiniz');
}
function moveSel(d) {
  const i = qIndex(S.sel), j = i + d;
  if (i < 0 || j < 0 || j >= S.questions.length) return;
  [S.questions[i], S.questions[j]] = [S.questions[j], S.questions[i]];
  changed();
}
function sortQuestions() { S.questions.sort((a, b) => srcKey(a) - srcKey(b)); changed(); toast('Sorular kaynak sırasına dizildi', 'ok'); }
function shuffleQuestions() {
  const a = S.questions;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  changed(); toast('Sorular karıştırıldı · Ctrl+Z ile geri alın', 'ok');
}
async function clearAll() {
  if (!(await confirmBox('Tüm soruları temizle', `${S.questions.length} soru testten kaldırılacak. Ctrl+Z ile geri alabilirsiniz.`, 'Temizle', true))) return;
  S.questions = []; S.sel = null; changed();
}
function clearMasks() {
  const n = S.masks.filter(m => m.docId === S.active).length;
  if (!n) { toast('Bu belgede silgi alanı yok.'); return; }
  S.masks = S.masks.filter(m => m.docId !== S.active); S.questions.forEach(ensureImg); changed(); toast(n + ' silgi alanı kaldırıldı');
}
async function detect(all) {
  const doc = activeDoc(); if (!doc) return;
  if (S.ws !== 'crop') setWS('crop');
  let pages = [];
  if (all) pages = doc.pages.map((_, i) => i);
  else {
    const vr = vp.getBoundingClientRect();
    let best = 0, bv = -1;
    pagesCrop.querySelectorAll('.page').forEach(el => {
      const r = el.getBoundingClientRect(), v = Math.min(r.bottom, vr.bottom) - Math.max(r.top, vr.top);
      if (v > bv) { bv = v; best = +el.dataset.n; }
    });
    pages = [best];
  }
  let added = 0;
  for (const n of pages) {
    status(`Sayfa ${n + 1} analiz ediliyor…`);
    const rects = await detectRects(doc, n);
    for (const r of rects) { await addQuestion(doc, n, r, { srcNum: r.srcNum, trim: false }); added++; }
  }
  if (added) { changed(); toast(`${added} soru algılandı. Kontrol edip gerekirse düzeltin.`, 'ok', 3600); }
  else toast('Yeni soru bulunamadı. Toleransı değiştirip tekrar deneyin ya da elle kırpın.', '', 3600);
}
async function importKey() {
  if (!S.questions.length) { toast('Önce soru ekleyin.'); return; }
  const r = await readAnswerKey();
  if (!r.found) { toast('PDF\'te cevap anahtarı bulunamadı.', 'err'); return; }
  changed(); toast(`Cevap anahtarı okundu: ${r.hits}/${S.questions.length} soru işaretlendi.`, 'ok', 3600);
}
function setAnswer(a) {
  const q = qById(S.sel); if (!q) return;
  if (a === 'E' && S.settings.choices === 4) return;
  q.answer = a; changed();
  const i = qIndex(q.id);
  if (a && i < S.questions.length - 1) { select(S.questions[i + 1].id); scrollToQ(qById(S.sel)); }
}

async function openFiles(files) {
  const list = [...files];
  for (const f of list) {
    if (/\.(json|tcraft)$/i.test(f.name)) { await openProjectFile(f); return; }
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) { toast(`${f.name}: PDF değil`, 'err'); continue; }
    try {
      status(`${f.name} açılıyor…`);
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await loadPdf(bytes, f.name);
      S.active = doc.id;
      if (!Hist.stack.length) commit();
      toast(`${f.name} açıldı · ${doc.pages.length} sayfa`, 'ok');
    } catch (e) { console.error(e); toast(`${f.name} açılamadı: ${e.message}`, 'err', 4000); }
  }
  if (S.docs.length) {
    S.ws = 'layout'; setWS('crop', true);
    requestAnimationFrame(fitZoom);
  }
}
async function closeDoc(id) {
  const d = docById(id); if (!d) return;
  const n = S.questions.filter(q => q.docId === id).length;
  if (n && !(await confirmBox('Belgeyi kapat', `${d.name} kapatılırsa bu belgeden kırpılan ${n} soru da kaldırılır. Bu işlem geri alınamaz.`, 'Kapat', true))) return;
  S.questions = S.questions.filter(q => q.docId !== id);
  S.masks = S.masks.filter(m => m.docId !== id);
  S.docs = S.docs.filter(x => x !== d);
  if (!qById(S.sel)) S.sel = null;
  Hist.stack = []; Hist.i = -1; commit();
  if (S.active === id) S.active = S.docs[0]?.id || null;
  if (!S.docs.length) { S.ws = 'crop'; pagesCrop.innerHTML = ''; renderAll(); scheduleLayout(); }
  else setWS(S.ws, true);
  refresh();
}
function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const slug = s => (s || 'test').toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c])).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'test';
function saveProject() {
  if (!S.docs.length) return;
  download(new Blob([projectJSON()], { type: 'application/json' }), slug(S.settings.title) + '.tcraft.json');
  toast('Proje kaydedildi', 'ok');
}
async function openProjectFile(f) {
  try {
    status('Proje açılıyor…');
    await loadProject(await f.text());
    S.ws = 'layout'; setWS('crop', true); requestAnimationFrame(fitZoom);
    toast(`Proje açıldı · ${S.questions.length} soru`, 'ok');
  } catch (e) { console.error(e); toast('Proje açılamadı: ' + e.message, 'err', 4000); }
}
async function exportDialog() {
  if (!S.questions.length) { toast('Testte soru yok.'); return; }
  const missing = S.questions.filter(q => !q.answer).length;
  const v = await modal('PDF olarak dışa aktar', `
    <label>Dosya adı<input type="text" id="exName" value="${esc(slug(S.settings.title))}.pdf"></label>
    <label>Kalite<select id="exDpi"><option value="150">Standart (150 dpi) — küçük dosya</option><option value="200" selected>Yüksek (200 dpi)</option><option value="300">Baskı (300 dpi)</option></select></label>
    <div style="color:var(--ink2)">${S.questions.length} soru · ${(S._pages || testLayout()).length} sayfa${missing && S.settings.answerKey ? ` · <b style="color:#f0b43c">${missing} sorunun cevabı işaretli değil</b>` : ''}</div>
    <div class="bar" id="exBar" hidden><i></i></div>`,
    [{ label: 'İptal', value: null }, { label: 'Yazdır', value: 'print' }, { label: 'PDF İndir', cls: 'primary', value: 'pdf' }]);
  if (!v) return;
  if (v === 'print') return doPrint();
  const name = (document.getElementById('exName')?.value || 'test.pdf').replace(/(\.pdf)?$/i, '.pdf');
  const dpi = +(document.getElementById('exDpi')?.value || 200);
  await withProgress('PDF oluşturuluyor…', p => exportPdf(name, dpi, p)).then(n => n && toast(`${name} kaydedildi · ${n} sayfa`, 'ok', 3200));
}
async function doPrint() {
  if (!S.questions.length) return;
  await withProgress('Yazdırma hazırlanıyor…', p => printTest(p));
}
async function withProgress(title, fn) {
  $('modal').innerHTML = `<h2>${esc(title)}</h2><div class="mb"><div class="bar"><i id="pgBar"></i></div><div id="pgTxt" style="color:var(--ink2)">Hazırlanıyor…</div></div>`;
  $('modalWrap').hidden = false;
  try {
    return await fn(p => { $('pgBar').style.width = Math.round(p * 100) + '%'; $('pgTxt').textContent = `%${Math.round(p * 100)}`; });
  } catch (e) { console.error(e); toast('Hata: ' + e.message, 'err', 4000); }
  finally { $('modalWrap').hidden = true; }
}
function showKeys() {
  const rows = [
    ['V / M / W / E', 'Seçim · Soru Kırp · Sihirli Seçim · Silgi'], ['H / Z', 'El · Yakınlaştır'], ['Boşluk (basılı)', 'Geçici El aracı'],
    ['1 – 5', 'Seçili soruya A–E cevabını ver ve sonrakine geç'], ['0', 'Cevabı temizle'], ['↑ / ↓', 'Önceki / sonraki soru'],
    ['[ / ]', 'Soruyu yukarı / aşağı taşı'], ['Del', 'Soruyu sil'], ['Ctrl+Z / Ctrl+Shift+Z', 'Geri al / yinele'],
    ['Ctrl+D / Ctrl+Shift+D', 'Bu sayfada / tümünde soruları algıla'], ['Ctrl+K', 'Cevap anahtarını PDF\'ten oku'],
    ['Ctrl+ + / − / 0 / 1', 'Yakınlaştır · uzaklaştır · sığdır · %100'], ['Ctrl+tekerlek', 'İmleç noktasına yakınlaştır'],
    ['F1 / F2', 'Kırp / Düzen çalışma alanı'], ['Tab', 'Panelleri gizle/göster'], ['Ctrl+O / S / E / P', 'Aç · Kaydet · Dışa aktar · Yazdır'],
  ];
  modal('Klavye kısayolları', `<table>${rows.map(r => `<tr><td><kbd>${esc(r[0])}</kbd></td><td>${esc(r[1])}</td></tr>`).join('')}</table>`, [{ label: 'Kapat', cls: 'primary' }]);
}

/* ---------------- Klavye ---------------- */
document.addEventListener('keydown', e => {
  if (!$('modalWrap').hidden) return;
  const tag = e.target.tagName, typing = (tag === 'INPUT' && !/checkbox|range|color/.test(e.target.type)) || tag === 'TEXTAREA' || tag === 'SELECT';
  if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
  const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (mod) {
    const map = {
      o: () => $('fileIn').click(), s: saveProject, e: exportDialog, p: doPrint, w: () => S.active && closeDoc(S.active),
      z: () => e.shiftKey ? doRedo() : doUndo(), y: doRedo, d: () => detect(e.shiftKey), k: importKey,
      '=': () => zoomBy(1.25), '+': () => zoomBy(1.25), '-': () => zoomBy(0.8), '0': fitZoom, '1': () => setZoom(1),
    };
    if (map[k]) { e.preventDefault(); map[k](); }
    return;
  }
  if (e.key === ' ') { if (!spaceHand) { spaceHand = true; vp.classList.add('spacehand'); } e.preventDefault(); return; }
  if (e.key === 'F1') { e.preventDefault(); setWS('crop'); return; }
  if (e.key === 'F2') { e.preventDefault(); setWS('layout'); return; }
  if (e.key === 'Tab') { e.preventDefault(); document.body.classList.toggle('nodock'); return; }
  if (e.key === 'Escape') { showMenu(null); select(null); return; }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delSel(); return; }
  if (e.key === '?') { showKeys(); return; }
  if (/^[1-5]$/.test(e.key) && S.sel) { setAnswer(LETTERS[+e.key - 1]); return; }
  if (e.key === '0' && S.sel) { setAnswer(''); return; }
  if (e.key === '[') { moveSel(-1); return; }
  if (e.key === ']') { moveSel(1); return; }
  if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (!S.questions.length) return;
    e.preventDefault();
    const i = qIndex(S.sel), j = clamp(i < 0 ? 0 : i + (e.key === 'ArrowUp' ? -1 : 1), 0, S.questions.length - 1);
    select(S.questions[j].id); scrollToQ(S.questions[j]); return;
  }
  const t = TOOLS.find(t => t && t.key === k);
  if (t) setTool(t.id);
});
document.addEventListener('keyup', e => { if (e.key === ' ') { spaceHand = false; vp.classList.remove('spacehand'); } });
window.addEventListener('blur', () => { spaceHand = false; vp.classList.remove('spacehand'); });

/* ---------------- Dosya girişleri, sürükle-bırak ---------------- */
$('fileIn').addEventListener('change', e => { openFiles(e.target.files); e.target.value = ''; });
$('projIn').addEventListener('change', e => { if (e.target.files[0]) openProjectFile(e.target.files[0]); e.target.value = ''; });
$('btnOpen').onclick = () => $('fileIn').click();
$('btnOpenProj').onclick = () => $('projIn').click();
$('btnExport').onclick = exportDialog;
let dragDepth = 0;
window.addEventListener('dragenter', e => { if (e.dataTransfer?.types.includes('Files')) { dragDepth++; document.body.classList.add('dragging'); } });
window.addEventListener('dragleave', () => { if (--dragDepth <= 0) { dragDepth = 0; document.body.classList.remove('dragging'); } });
window.addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
window.addEventListener('drop', e => {
  if (!e.dataTransfer?.files.length) return;
  e.preventDefault(); dragDepth = 0; document.body.classList.remove('dragging');
  openFiles(e.dataTransfer.files);
});
window.addEventListener('resize', () => { if (S.ws === 'layout') scheduleLayout(); });
window.addEventListener('beforeunload', e => { if (S.questions.length) { e.preventDefault(); e.returnValue = ''; } });

/* ---------------- Başlat ---------------- */
renderMenus();
pagesLayout.style.display = 'none';
renderAll();
if (!window.pdfjsLib) toast('PDF kütüphanesi yüklenemedi. İnternet bağlantınızı kontrol edin.', 'err', 8000);

// Beklenmeyen hataları kullanıcıya göster
window.addEventListener('error', e => { console.error(e.error || e.message); toast('Beklenmeyen bir hata oluştu: ' + (e.message || 'bilinmiyor'), 'err', 5000); });
window.addEventListener('unhandledrejection', e => { console.error(e.reason); toast('İşlem tamamlanamadı: ' + (e.reason?.message || e.reason || 'bilinmiyor'), 'err', 5000); });
}
