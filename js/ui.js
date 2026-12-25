'use strict';
/* TestCrafter — arayüz */
{
const $ = id => document.getElementById(id);
const vp = $('viewport'), pagesCrop = $('pagesCrop'), pagesLayout = $('pagesLayout');
const CSS_PT = 96 / 72, CSS_MM = 96 / 25.4;
const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

/* ---------------- Simgeler ---------------- */
const IC = {   // Lucide (ISC) — vendor/lucide/LICENSE
  select: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z"/></svg>',
  crop: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>',
  magic: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72"/><path d="m14 7 3 3"/><path d="M5 6v4"/><path d="M19 14v4"/><path d="M10 2v2"/><path d="M7 8H3"/><path d="M21 16h-4"/><path d="M11 3H9"/></svg>',
  erase: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"/><path d="m5.082 11.09 8.828 8.828"/></svg>',
  hand: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 11V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2 2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2 2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/></svg>',
  zoom: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" x2="16.65" y1="21" y2="16.65"/><line x1="11" x2="11" y1="8" y2="14"/><line x1="8" x2="14" y1="11" y2="11"/></svg>',
  layout: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M12 3v18"/></svg>',
  close: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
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
function toast(msg, kind = '', ms = 2600, action) {
  const t = document.createElement('div');
  t.className = 'tst ' + kind; t.textContent = msg;
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn'; b.textContent = action.label;
    b.onclick = () => { t.remove(); action.f(); };
    t.appendChild(b);
  }
  $('toast').appendChild(t);
  while ($('toast').children.length > 3) $('toast').firstChild.remove();
  setTimeout(() => t.remove(), ms);
  status(msg);
}
const undoToast = msg => toast(msg, 'ok', 5000, { label: tr('Geri Al'), f: doUndo });
function status(msg) { $('stMsg').textContent = msg; }

function modal(title, bodyHTML, buttons) {
  return new Promise(res => {
    const m = $('modal'), back = document.activeElement;
    m.setAttribute('aria-label', title);
    m.innerHTML = `<h2>${esc(title)}</h2><div class="mb">${bodyHTML}</div><div class="mf">${
      buttons.map((b, i) => `<button class="btn ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>`;
    $('modalWrap').hidden = false;
    const close = v => {
      $('modalWrap').hidden = true; $('modalWrap').onpointerdown = null;
      document.removeEventListener('keydown', onKey, true);
      back?.isConnected && back.focus?.({ preventScroll: true });
      res(v);
    };
    $('modalWrap').onpointerdown = e => { if (e.target === $('modalWrap')) close(null); };
    const onKey = e => {
      if (e.key === 'Tab') {   // odak iletişim kutusunda kalsın
        const f = [...m.querySelectorAll('input,select,button')], i = f.indexOf(document.activeElement);
        e.preventDefault(); e.stopPropagation();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
      }
      if (e.key === 'Escape') { e.stopPropagation(); close(null); }
      if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.stopPropagation(); e.preventDefault(); const p = buttons.findIndex(b => /primary|danger/.test(b.cls || '')); if (p >= 0) close(buttons[p].value ?? p); }
    };
    document.addEventListener('keydown', onKey, true);
    m.querySelectorAll('.mf button').forEach(b => b.onclick = () => { const bt = buttons[+b.dataset.i]; close(bt.value ?? +b.dataset.i); });
    setTimeout(() => (m.querySelector('.mb input') || m.querySelector('.btn.primary,.btn.danger'))?.focus(), 30);
  });
}
const confirmBox = (title, msg, ok, danger) =>
  modal(title, `<div>${esc(msg)}</div>`, [{ label: tr('İptal'), value: false }, { label: ok, cls: danger ? 'danger' : 'primary', value: true }]);

/* ---------------- Menüler ---------------- */
const MENUS = [
  { label: 'Dosya', items: () => [
    { l: tr('Yeni Proje'), f: newProject, d: !S.docs.length },
    { l: tr('PDF Aç…'), k: 'Ctrl+O', f: () => $('fileIn').click() },
    { l: tr('Proje Aç…'), f: () => $('projIn').click() },
    { l: tr('Projeyi Kaydet'), k: 'Ctrl+S', f: saveProject, d: !S.docs.length },
    '-',
    { l: tr('PDF Olarak Dışa Aktar…'), k: 'Ctrl+E', f: exportDialog, d: !S.questions.length },
    { l: tr('Yazdır…'), k: 'Ctrl+P', f: doPrint, d: !S.questions.length },
    '-',
    { l: tr('Etkin Belgeyi Kapat'), k: 'Alt+W', f: () => S.active && closeDoc(S.active), d: !S.active },
  ] },
  { label: 'Düzenle', items: () => [
    { l: tr('Geri Al'), k: 'Ctrl+Z', f: doUndo, d: !canUndo() },
    { l: tr('Yinele'), k: 'Ctrl+Shift+Z', f: doRedo, d: !canRedo() },
    '-',
    { l: tr('Seçili Soruyu Sil'), k: 'Del', f: delSel, d: !S.sel },
    { l: tr('Seçili Soruyu Yukarı Taşı'), k: 'Alt+↑', f: () => moveSel(-1), d: !S.sel },
    { l: tr('Seçili Soruyu Aşağı Taşı'), k: 'Alt+↓', f: () => moveSel(1), d: !S.sel },
    '-',
    { l: tr('Soruları Kaynak Sırasına Diz'), f: sortQuestions, d: S.questions.length < 2 },
    { l: tr('Soruları Karıştır'), f: shuffleQuestions, d: S.questions.length < 2 },
    { l: tr('Tüm Soruları Temizle…'), f: clearAll, d: !S.questions.length },
  ] },
  { label: 'Soru', items: () => [
    { l: tr('Bu Sayfadaki Soruları Algıla'), k: 'Ctrl+D', f: () => detect(false), d: !S.active },
    { l: tr('Tüm Sayfalardaki Soruları Algıla'), k: 'Ctrl+Shift+D', f: () => detect(true), d: !S.active },
    '-',
    { l: tr('Cevap Anahtarını PDF\'ten Oku'), k: 'Ctrl+K', f: importKey, d: !S.questions.length },
    { l: tr('Tüm Cevapları Temizle'), f: () => { S.questions.forEach(q => q.answer = ''); changed(); }, d: !S.questions.length },
  ] },
  { label: 'Görünüm', items: () => [
    { l: tr('Yakınlaştır'), k: 'Ctrl++', f: () => zoomBy(1.25) },
    { l: tr('Uzaklaştır'), k: 'Ctrl+−', f: () => zoomBy(0.8) },
    { l: tr('Ekrana Sığdır'), k: 'Ctrl+0', f: fitZoom },
    { l: tr('Gerçek Boyut'), k: 'Ctrl+1', f: () => setZoom(1) },
    '-',
    { l: tr('Kırp Çalışma Alanı'), k: 'F1', f: () => setWS('crop'), d: !S.docs.length },
    { l: tr('Düzen Çalışma Alanı'), k: 'F2', f: () => setWS('layout') },
    { l: tr('Panelleri Göster/Gizle'), k: 'F4', f: togglePanels },
    '-',
    ...Object.entries(LANGS).map(([id, l]) => ({ l, on: LANG === id, f: () => setLang(id) })),
  ] },
  { label: 'Yardım', items: () => [
    { l: tr('Klavye Kısayolları'), k: '?', f: showKeys },
    { l: tr('TestCrafter Hakkında'), f: () => modal('TestCrafter', `<div>${tr('PDF\'ten soru kırpma ve test oluşturma aracı. Tüm işlemler tarayıcınızda yapılır, dosyalarınız hiçbir yere yüklenmez.')}</div><div style="color:var(--ink2)">${tr('Otomatik kayıt yalnızca bu tarayıcıda saklanır. Ortak bilgisayarda işiniz bitince Dosya › Yeni Proje ile silebilirsiniz.')}</div>`, [{ label: tr('Kapat'), cls: 'primary' }]) },
  ] },
];
let openMenu = null;
function renderMenus() {
  $('menus').innerHTML = MENUS.map((m, i) => `<button data-m="${i}" aria-haspopup="menu">${esc(tr(m.label))}</button>`).join('');
}
function openDropdown(items, x, y) {
  const dd = document.createElement('div');
  dd.className = 'dd'; dd.setAttribute('role', 'menu');
  dd.innerHTML = items.map((it, j) => it === '-' ? '<hr>' : it.ans ?
    `<div class="ddans"><span>${tr('Cevap')}</span><div class="seg ansseg">${it.ans.map(a => `<button data-da="${a}" class="${it.cur === a ? 'on' : ''}">${a || '–'}</button>`).join('')}</div></div>` :
    `<button data-j="${j}" role="menuitem" class="${it.on ? 'chk' : ''}" ${it.d ? 'disabled' : ''}><span>${esc(it.l)}</span>${it.k ? `<kbd>${esc(it.k)}</kbd>` : ''}</button>`).join('');
  dd.addEventListener('click', e => {
    const a = e.target.closest('[data-da]'), b = e.target.closest('button[data-j]');
    if (!a && !b) return;
    showMenu(null);
    if (a) items.find(it => it.ans).f(a.dataset.da); else items[+b.dataset.j].f();
  });
  $('menuLayer').appendChild(dd);
  dd.style.left = clamp(x, 4, Math.max(4, innerWidth - dd.offsetWidth - 4)) + 'px';
  dd.style.top = clamp(y, 4, Math.max(4, innerHeight - dd.offsetHeight - 4)) + 'px';
}
function showMenu(i) {
  $('menuLayer').innerHTML = '';
  document.querySelectorAll('#menus>button').forEach(b => { b.classList.toggle('open', +b.dataset.m === i); b.setAttribute('aria-expanded', +b.dataset.m === i); });
  openMenu = i;
  if (i === null) return;
  const r = document.querySelector(`#menus>button[data-m="${i}"]`).getBoundingClientRect();
  openDropdown(MENUS[i].items(), r.left, r.bottom);
}
function menuKey(e) {
  const btns = [...document.querySelectorAll('.dd button:not(:disabled)')], i = btns.indexOf(document.activeElement);
  if (e.key === 'Escape') {
    const m = openMenu; showMenu(null);
    if (typeof m === 'number') document.querySelector(`#menus>button[data-m="${m}"]`).focus();
  } else if (e.key === 'ArrowDown') btns[(i + 1) % btns.length]?.focus();
  else if (e.key === 'ArrowUp') btns[(i <= 0 ? btns.length : i) - 1]?.focus();
  else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && typeof openMenu === 'number') {
    showMenu((openMenu + (e.key === 'ArrowLeft' ? -1 : 1) + MENUS.length) % MENUS.length);
    document.querySelector('.dd button:not(:disabled)')?.focus();
  } else if (e.key === 'Tab') { showMenu(null); return; }
  else if (e.key === 'Enter' || e.key === ' ') return;
  e.preventDefault();
}
/* Sağ tık menüsü: kırpma kutusu, soru satırı ve test sayfası */
function questionMenu(e, id) {
  const q = qById(id); if (!q) return;
  e.preventDefault(); select(id); showMenu(null);
  const brk = v => () => { q.brk = q.brk === v ? '' : v; changed(); }, i = qIndex(id);
  openMenu = 'ctx';
  openDropdown([
    { ans: ['', ...LETTERS.slice(0, S.settings.choices)], cur: q.answer, f: a => { q.answer = a; changed(); } }, '-',
    { l: tr('Kaynağa git'), f: () => goToSource(q) },
    { l: tr('Yukarı Taşı'), k: 'Alt+↑', f: () => moveSel(-1), d: i === 0 },
    { l: tr('Aşağı Taşı'), k: 'Alt+↓', f: () => moveSel(1), d: i === S.questions.length - 1 }, '-',
    { l: tr('Yeni sütunda başlat'), on: q.brk === 'col', f: brk('col') },
    { l: tr('Yeni sayfada başlat'), on: q.brk === 'page', f: brk('page') }, '-',
    { l: tr('Sil'), k: 'Del', f: delSel },
  ], e.clientX, e.clientY);
}
$('menus').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  showMenu(openMenu === +b.dataset.m ? null : +b.dataset.m);
});
$('menus').addEventListener('mouseover', e => {
  const b = e.target.closest('button');
  if (b && typeof openMenu === 'number' && openMenu !== +b.dataset.m) showMenu(+b.dataset.m);
});
document.addEventListener('pointerdown', e => {
  if (openMenu !== null && !e.target.closest('.dd') && !e.target.closest('#menus')) showMenu(null);
}, true);

/* ---------------- Araç çubuğu ---------------- */
function renderToolbar() {
  const inLayout = S.ws === 'layout';
  $('toolbar').innerHTML = TOOLS.map(t => t ? `<button class="tool ${S.tool === t.id ? 'on' : ''}" data-t="${t.id}" title="${esc(tr(t.name))} (${t.key.toUpperCase()})" aria-label="${esc(tr(t.name))}" aria-pressed="${S.tool === t.id}" ${inLayout && t.crop && t.id !== 'select' ? 'disabled' : ''}>${IC[t.id]}</button>` : '<div class="tsep"></div>').join('') +
    `<label class="fg" title="${esc(tr('Vurgu rengi — testteki başlık, çerçeve ve çizgilerin rengi'))}" style="background:${esc(S.settings.accent)}"><input type="color" id="fgColor" value="${esc(S.settings.accent)}"></label>`;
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

/* ---------------- Dile göre sayılar ---------------- */
const pctText = v => LANG === 'tr' ? '%' + Math.round(v) : Math.round(v) + '%';
const nQ = n => tr(n === 1 ? '1 soru' : '{n} soru', { n });
const nPages = n => tr(n === 1 ? '1 sayfa' : '{n} sayfa', { n });

/* ---------------- Seçenekler çubuğu ---------------- */
function renderOpts() {
  const o = S.opts, t = S.tool, q = qById(S.sel);
  let h = '';
  if (S.ws === 'layout' && !['hand', 'zoom'].includes(t)) {
    h = `<span class="hint">${tr('Test düzeni')} · ${nPages(S._pages ? S._pages.length : 0)} · ${nQ(S.questions.length)}</span><span class="sep"></span>
      <button class="btn" data-a="fit">${tr('Ekrana Sığdır')}</button><button class="btn" data-a="z100">${pctText(100)}</button>
      <span class="sep"></span><span class="hint">${tr('Soruya tıklayıp seçin, çift tıklayarak kaynağına gidin.')}</span>`;
  } else if (t === 'select') {
    h = q ? `<span>${tr('Soru {n}', { n: qNum(q) })}</span><span class="hint">${esc(docById(q.docId)?.name || '')} · ${tr('sayfa {n}', { n: q.page + 1 })}</span><span class="sep"></span>
      <button class="btn" data-a="up">${tr('Yukarı')}</button><button class="btn" data-a="down">${tr('Aşağı')}</button><button class="btn" data-a="del">${tr('Sil')}</button>`
      : '<span class="hint">' + tr('Bir kırpma kutusuna tıklayıp taşıyın; tutamaçlardan boyutlandırın.') + '</span>';
  } else if (t === 'crop') {
    h = `<label><input type="checkbox" data-o="autoTrim" ${o.autoTrim ? 'checked' : ''}>${tr('Kenarları otomatik kırp')}</label>
      <label><input type="checkbox" data-o="hideNums" ${o.hideNums ? 'checked' : ''}>${tr('Orijinal soru numarasını gizle')}</label>
      <label>${tr('Dolgu')} <input type="number" data-o="pad" min="0" max="30" value="${o.pad}"> pt</label>
      <span class="sep"></span><span class="hint">${tr('Soruyu sürükleyerek çerçeveleyin.')}</span>`;
  } else if (t === 'magic') {
    h = `<label>${tr('Tolerans')} <input type="range" data-o="tol" min="4" max="40" value="${o.tol}"><b id="tolV">${o.tol}</b></label>
      <span class="sep"></span><button class="btn" data-a="detect">${tr('Bu sayfayı algıla')}</button><button class="btn" data-a="detectAll">${tr('Tüm sayfaları algıla')}</button>
      <span class="sep"></span><span class="hint">${tr('Soruya tıklayın: içerik bloğu otomatik seçilir.')}</span>`;
  } else if (t === 'erase') {
    h = `<span class="hint">${tr('Kırpılan soruda görünmesin istediğiniz alanı (filigran, logo, not) sürükleyerek beyazla kapatın.')}</span>
      <span class="sep"></span><button class="btn" data-a="clrMasks">${tr('Bu belgedeki silgileri temizle')}</button>`;
  } else {
    h = `<button class="btn" data-a="zout">−</button><span id="optZ">${pctText(curZoom() * 100)}</span><button class="btn" data-a="zin">+</button>
      <span class="sep"></span><button class="btn" data-a="fit">${tr('Ekrana Sığdır')}</button><button class="btn" data-a="z100">${pctText(100)}</button>
      <span class="sep"></span><span class="hint">${t === 'zoom' ? tr('Tıkla: yakınlaştır · Alt+tıkla: uzaklaştır') : tr('Sürükleyerek gezin · Boşluk tuşunu basılı tutarak her araçta kullanılabilir')}</span>`;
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
  autosaveSoon();
  if (k !== 'tol') { S.questions.forEach(ensureImg); refresh(); }
});

/* ---------------- Sekmeler ---------------- */
function renderTabs() {
  $('tabs').innerHTML = S.docs.map(d =>
    `<div class="tab ${S.ws === 'crop' && S.active === d.id ? 'on' : ''}" data-doc="${d.id}" title="${esc(d.name)}">${esc(d.name)} <span class="x" data-close="${d.id}" title="${tr('Kapat')}">${IC.close}</span></div>`).join('') +
    `<div class="tab lay ${S.ws === 'layout' ? 'on' : ''}" data-lay="1">${IC.layout}${tr('Test düzeni')}${S.questions.length && S._pages ? ' · ' + nPages(S._pages.length) : ''}</div>`;
  document.querySelectorAll('#wsSwitch button').forEach(b => b.classList.toggle('on', b.dataset.ws === S.ws));
  $('docTitle').textContent = S.ws === 'layout' ? tr('Test düzeni') + ' — ' + (S.settings.title || tr('Adsız')) : (activeDoc()?.name || '');
}
$('tabs').addEventListener('click', e => {
  const c = e.target.closest('[data-close]');
  if (c) { closeDoc(c.dataset.close); return; }
  const t = e.target.closest('.tab'); if (!t) return;
  if (t.dataset.lay) setWS('layout');
  else { S.active = t.dataset.doc; setWS('crop', true); }
});
$('wsSwitch').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setWS(b.dataset.ws); });

const scrolls = new Map();
let viewKey = null;
function setWS(ws, rebuild) {
  if (ws === 'crop' && !S.docs.length) { toast(tr('Önce bir PDF açın.')); return; }
  const changedWs = S.ws !== ws;
  if (viewKey) scrolls.set(viewKey, vp.scrollTop);   // her belgenin kaydırma konumu hatırlanır
  S.ws = ws;
  if (ws === 'layout' && ['crop', 'magic', 'erase'].includes(S.tool)) S.tool = 'select';
  if (ws === 'crop' && changedWs && S.tool === 'select' && !S.questions.length) S.tool = 'crop';
  if (ws === 'crop' && (rebuild || changedWs)) buildCropPages();
  pagesCrop.style.display = ws === 'crop' ? '' : 'none';
  pagesLayout.style.display = ws === 'layout' ? '' : 'none';
  renderAll();
  if (ws === 'layout') { renderLayout(); if (changedWs && !S._fitL) { S._fitL = 1; fitZoom(); } }
  viewKey = ws === 'layout' ? 'layout' : S.active;
  if (rebuild || changedWs) vp.scrollTop = scrolls.get(viewKey) || 0;
  if ($('p-thumbs').classList.contains('on')) renderThumbs();
  updatePageNav();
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
    el.innerHTML = `<div class="lbl">${tr('Sayfa {n}', { n: n + 1 })}</div><canvas></canvas><div class="ov"></div>`;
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
      ms.map(m => `<div class="mask" data-mid="${m.id}" style="${boxStyle(m, P)}"><b class="mx" data-mid="${m.id}" title="${tr('Silgiyi kaldır')}">×</b></div>`).join('') +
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
  const u = ev => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', u); window.removeEventListener('pointercancel', u); up && up(ev); };
  window.addEventListener('pointermove', mv);
  window.addEventListener('pointerup', u);
  window.addEventListener('pointercancel', u);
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
    status(tr('Analiz ediliyor…'));
    const r = await magicRect(doc, n, pt);
    if (!r) { toast(tr('Bu noktada içerik bulunamadı.')); return; }
    const ex = S.questions.find(q => q.docId === doc.id && q.page === n && overlap(q, r) > 0.8);
    if (ex) { select(ex.id); toast(tr('Bu soru zaten kırpılmış.')); return; }
    const q = await addQuestion(doc, n, r, { trim: false });
    S.sel = q.id; flash(el, r, P); changed(); status(tr('Soru {n} eklendi', { n: qNum(q) }));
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
      $('stPos').textContent = `${Math.round(r.w)} × ${Math.round(r.h)} pt`;
    }, async ev => {
      rb.remove();
      if (ev.type === 'pointercancel') return;
      if (r.w < 6 || r.h < 6) { if (boxEl) select(boxEl.dataset.id); else if (t === 'crop') select(null); return; }
      if (t === 'erase') {
        S.masks.push({ id: uid('m'), docId: doc.id, page: n, ...r });
        S.questions.forEach(ensureImg); changed(); status(tr('Silgi alanı eklendi'));
      } else {
        const q = await addQuestion(doc, n, r);
        S.sel = q.id; changed(); status(tr('Soru {n} eklendi', { n: qNum(q) }));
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
    $('stPos').textContent = `${Math.round(q.w)} × ${Math.round(q.h)} pt`;
  }, () => { ensureImg(q); changed(); });
}

pagesCrop.addEventListener('pointermove', e => {
  const el = e.target.closest('.page'); if (!el || !activeDoc()) return;
  const n = +el.dataset.n, P = activeDoc().pages[n], p = toPt(e, el, P);
  $('stPos').textContent = `X ${Math.round(p.x)}  Y ${Math.round(p.y)} pt`;
});

pagesCrop.addEventListener('contextmenu', e => { const b = e.target.closest('.box'); if (b) questionMenu(e, b.dataset.id); });
pagesCrop.addEventListener('dblclick', e => { if (S.tool === 'select' && e.target.closest('.box')) showPanel('props'); });

/* ---------------- Sayfa gezinme ---------------- */
const pageEls = () => [...(S.ws === 'layout' ? pagesLayout : pagesCrop).children];
function visiblePage() {
  const vr = vp.getBoundingClientRect();
  let best = 0, bv = -Infinity;
  pageEls().forEach((el, i) => {
    const r = el.getBoundingClientRect(), v = Math.min(r.bottom, vr.bottom) - Math.max(r.top, vr.top);
    if (v > bv + 1) { bv = v; best = i; }
  });
  return best;
}
function gotoPage(i) {
  const els = pageEls(), el = els[clamp(i, 0, els.length - 1)]; if (!el) return;
  vp.scrollTop += el.getBoundingClientRect().top - vp.getBoundingClientRect().top - 30;
  updatePageNav();
}
function updatePageNav() {
  const total = pageEls().length, cur = visiblePage();
  $('pgNav').hidden = !total;
  $('pgTotal').textContent = '/ ' + total;
  if (document.activeElement !== $('pgIn')) $('pgIn').value = cur + 1;
  $('pgPrev').disabled = cur <= 0; $('pgNext').disabled = cur >= total - 1;
  if (S.ws === 'crop') document.querySelectorAll('#thumbs .th').forEach(t => t.classList.toggle('on', +t.dataset.n === cur));
}
let navRaf = 0;
vp.addEventListener('scroll', () => { navRaf ||= requestAnimationFrame(() => { navRaf = 0; updatePageNav(); }); });
$('pgPrev').onclick = () => gotoPage(visiblePage() - 1);
$('pgNext').onclick = () => gotoPage(visiblePage() + 1);
$('pgIn').addEventListener('change', e => { gotoPage((Math.round(+e.target.value) || 1) - 1); e.target.blur(); updatePageNav(); });
$('zOut').onclick = () => zoomBy(0.8);
$('zIn').onclick = () => zoomBy(1.25);
$('stZoom').onclick = fitZoom;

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
  if (empty) { pagesLayout.innerHTML = ''; updateStatus(); updatePageNav(); return; }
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
    el.querySelector('.lbl').textContent = tr('Sayfa {n}', { n: i + 1 }) + ' / ' + pages.length;
    const W = Math.round(cw * dpr()), H = Math.round(ch * dpr());
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    drawTestPage(c.getContext('2d'), pg, i, W / A4.w, { sel: S.sel });
  });
  updateStatus();
  updatePageNav();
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
pagesLayout.addEventListener('contextmenu', e => { const it = layoutHit(e); if (it) questionMenu(e, it.q.id); });
pagesLayout.addEventListener('dblclick', e => { const it = layoutHit(e); if (it) goToSource(it.q); });
pagesLayout.addEventListener('pointermove', e => {
  const el = e.target.closest('.page'); if (!el) return;
  const r = el.getBoundingClientRect();
  $('stPos').textContent = `X ${Math.round((e.clientX - r.left) / r.width * A4.w)}  Y ${Math.round((e.clientY - r.top) / r.height * A4.h)} mm`;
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
  const oz = $('optZ'); if (oz) oz.textContent = pctText(z * 100);
  updatePageNav();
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
function showPanel(p) {
  if (panelsHidden()) togglePanels();
  document.querySelector(`.ptabs [data-p="${p}"]`).click();
}
const narrow = matchMedia('(max-width:900px)');
const panelsHidden = () => narrow.matches ? !document.body.classList.contains('showdock') : document.body.classList.contains('nodock');
function togglePanels() {
  document.body.classList.toggle(narrow.matches ? 'showdock' : 'nodock');
  if (!narrow.matches) store.set('tc.nodock', document.body.classList.contains('nodock') ? '1' : '');
}
document.querySelectorAll('.ptabs').forEach(tb => tb.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  tb.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
  tb.parentElement.querySelectorAll('.pbody').forEach(p => p.classList.toggle('on', p.id === 'p-' + b.dataset.p));
  if (b.dataset.p === 'thumbs') renderThumbs();
}));

function renderQList() {
  const L = $('qlist');
  $('qcount').textContent = nQ(S.questions.length);
  if (!S.questions.length) {
    L.innerHTML = `<div class="qempty">${tr('Henüz soru yok.')}<br>${tr('Soru Kırp (M) ile çerçeveleyin, Sihirli Seçim (W) ile tıklayın ya da soruları otomatik algılatın.')}${S.docs.length ? `<div class="qacts"><button class="btn primary" data-det="all">${tr('Tüm sayfaları algıla')}</button><button class="btn" data-det="one">${tr('Bu sayfayı algıla')}</button></div>` : ''}</div>`;
    return;
  }
  L.innerHTML = S.questions.map((q, i) => {
    const e = imgOf(q), d = docById(q.docId);
    return `<div class="qrow ${q.id === S.sel ? 'sel' : ''}" draggable="true" data-id="${q.id}">
      <span class="qn">${S.settings.startNum + i}</span>
      ${e ? `<img class="qth" src="${e.thumb}" alt="">` : '<span class="qth"></span>'}
      <div class="qmeta"><b>${tr('Soru {n}', { n: S.settings.startNum + i })}${q.brk ? ' · ⤓ ' + (q.brk === 'page' ? tr('sayfa') : tr('sütun')) : ''}</b><small>${esc(d ? d.name : '?')} · ${tr('s.{n}', { n: q.page + 1 })}${q.srcNum != null ? ' · ' + tr('orj. {n}', { n: q.srcNum }) : ''}</small></div>
      <button class="ans ${q.answer ? '' : 'blank'}" data-ans="${q.id}" title="${tr('Cevap (tıklayarak değiştir · 1–5 tuşları)')}">${q.answer || '–'}</button>
    </div>`;
  }).join('');
}
let dragId = null;
$('qlist').addEventListener('contextmenu', e => { const r = e.target.closest('.qrow'); if (r) questionMenu(e, r.dataset.id); });
$('qlist').addEventListener('click', e => {
  const det = e.target.closest('[data-det]');
  if (det) { detect(det.dataset.det === 'all'); return; }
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
  if (!q) { P.innerHTML = `<div class="props"><div class="none">${tr('Bir soru seçin.')}<br>${tr('Seçili sorunun cevabını, ölçeğini ve yerleşimini buradan ayarlayabilirsiniz.')}</div></div>`; return; }
  const e = imgOf(q), d = docById(q.docId), L = LETTERS.slice(0, S.settings.choices);
  P.innerHTML = `<div class="props">
    <div class="big">${e ? `<img src="${e.thumb}" alt="">` : ''}</div>
    <div class="row"><span>${tr('Cevap')}</span><div class="seg ansseg">${['', ...L].map(a => `<button data-pa="${a}" class="${q.answer === a ? 'on' : ''}">${a || '–'}</button>`).join('')}</div></div>
    <div class="row"><span>${tr('Ölçek')}</span><div class="scale"><input type="range" id="pScale" min="40" max="150" step="5" value="${Math.round((q.scale || 1) * 100)}"><b id="pScaleV">${pctText((q.scale || 1) * 100)}</b></div></div>
    <div class="row"><span>${tr('Yerleşim')}</span><select id="pBrk"><option value="">${tr('Normal akış')}</option><option value="col" ${q.brk === 'col' ? 'selected' : ''}>${tr('Yeni sütunda başlat')}</option><option value="page" ${q.brk === 'page' ? 'selected' : ''}>${tr('Yeni sayfada başlat')}</option></select></div>
    <div class="src"><b>${esc(d ? d.name : '?')}</b> · ${tr('sayfa {n}', { n: q.page + 1 })}${q.srcNum != null ? ' · ' + tr('orijinal no {n}', { n: q.srcNum }) : ''}<br>${e ? `${(e.wPt * PT2MM).toFixed(1)} × ${(e.hPt * PT2MM).toFixed(1)} mm` : ''}</div>
    <div class="xywh">${['x', 'y', 'w', 'h'].map((k, i) => `<label>${['X', 'Y', tr('Gen.'), tr('Yük.')][i]} (pt)<input type="number" data-px="${k}" value="${Math.round(q[k])}"></label>`).join('')}</div>
    <div class="acts"><button class="btn" id="pGo">${tr('Kaynağa git')}</button><button class="btn" id="pDel">${tr('Sil')}</button></div>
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
  if (e.target.id === 'pScale') { const q = qById(S.sel); q.scale = +e.target.value / 100; $('pScaleV').textContent = pctText(e.target.value); scheduleLayout(); }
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
let thumbIO;
function renderThumbs() {
  const doc = activeDoc(), T = $('thumbs');
  if (!doc) { T.innerHTML = '<div class="qempty" style="grid-column:1/-1">' + tr('Açık belge yok.') + '</div>'; return; }
  T.innerHTML = doc.pages.map((p, n) => {
    const c = S.questions.filter(q => q.docId === doc.id && q.page === n).length;
    return `<div class="th" data-n="${n}"><div class="ti" style="aspect-ratio:${p.w}/${p.h}">${c ? `<span class="cnt">${c}</span>` : ''}</div>${tr('Sayfa {n}', { n: n + 1 })}</div>`;
  }).join('');
  // Yalnızca görünen küçük resimler çizilir
  thumbIO?.disconnect();
  thumbIO = new IntersectionObserver(ents => ents.forEach(async en => {
    if (!en.isIntersecting) return;
    const el = en.target; thumbIO.unobserve(el);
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
  }), { root: $('p-thumbs'), rootMargin: '300px' });
  T.querySelectorAll('.th').forEach(el => thumbIO.observe(el));
  updatePageNav();
}
$('thumbs').addEventListener('click', e => {
  const t = e.target.closest('.th'); if (!t) return;
  if (S.ws !== 'crop') setWS('crop');
  gotoPage(+t.dataset.n);
});

/* Test ayarları */
const SWATCHES = ['#f5821f', '#e53935', '#d81b60', '#1e88e5', '#00897b', '#43a047', '#5e35b1', '#333333'];
function syncSettingsUI() {
  const st = S.settings;
  if (document.activeElement !== $('setTitle')) $('setTitle').value = st.title;
  if (document.activeElement !== $('setSub')) $('setSub').value = st.subtitle;
  if (document.activeElement !== $('setKeyT')) $('setKeyT').value = st.keyTitle;
  $('setKeyT').disabled = !st.answerKey;
  $('setGap').value = st.gap; $('setStart').value = st.startNum;
  $('setKey').checked = st.answerKey; $('setKeyCol').checked = st.keyNewCol; $('setKeyCol').disabled = !st.answerKey;
  $('setNums').checked = st.pageNums;
  const seg = (id, v) => $(id).querySelectorAll('button').forEach(b => b.classList.toggle('on', +b.dataset.v === v));
  seg('setCols', st.cols); seg('setPer', st.perCol); seg('setCh', st.choices);
  $('setGap').disabled = st.perCol > 0;
  $('setSw').innerHTML = SWATCHES.map(c => `<button data-c="${c}" style="background:${c}" class="${c.toLowerCase() === st.accent.toLowerCase() ? 'on' : ''}" title="${c}"></button>`).join('') +
    `<label title="${tr('Özel renk')}"><input type="color" id="setColor" value="${esc(st.accent)}"></label>`;
}
function setAccent(c, doCommit = true) {
  S.settings.accent = c;
  if (doCommit) { changed(); } else { scheduleLayout(); const fg = document.querySelector('.fg'); if (fg) fg.style.background = c; }
}
let titleT;
$('setTitle').addEventListener('input', e => { S.settings.title = e.target.value; scheduleLayout(); clearTimeout(titleT); titleT = setTimeout(commit, 600); });
$('setSub').addEventListener('input', e => { S.settings.subtitle = e.target.value; scheduleLayout(); clearTimeout(titleT); titleT = setTimeout(commit, 600); });
$('setKeyT').addEventListener('input', e => { S.settings.keyTitle = e.target.value; scheduleLayout(); clearTimeout(titleT); titleT = setTimeout(commit, 600); });
$('setGap').addEventListener('change', e => { S.settings.gap = clamp(+e.target.value || 0, 0, 60); changed(); });
$('setStart').addEventListener('change', e => { S.settings.startNum = clamp(Math.round(+e.target.value) || 1, 1, 999); changed(); });
$('setKey').addEventListener('change', e => { S.settings.answerKey = e.target.checked; changed(); });
$('setKeyCol').addEventListener('change', e => { S.settings.keyNewCol = e.target.checked; changed(); });
$('setNums').addEventListener('change', e => { S.settings.pageNums = e.target.checked; changed(); });
[['setCols', 'cols'], ['setPer', 'perCol'], ['setCh', 'choices']].forEach(([id, k]) => $(id).addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  S.settings[k] = +b.dataset.v;
  if (k === 'choices') S.questions.forEach(q => { if (LETTERS.indexOf(q.answer) >= S.settings.choices) q.answer = ''; });
  changed();
}));
$('setSw').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) setAccent(b.dataset.c); });
$('setSw').addEventListener('input', e => { if (e.target.id === 'setColor') setAccent(e.target.value, false); });
$('setSw').addEventListener('change', e => { if (e.target.id === 'setColor') setAccent(e.target.value); });

/* ---------------- Durum ---------------- */
function updateStatus() {
  $('stZoom').textContent = pctText(curZoom() * 100);
  const pc = S.questions.length && S._pages ? S._pages.length : 0;
  const ans = S.questions.filter(q => q.answer).length;
  $('stCount').textContent = S.questions.length ? `${nQ(S.questions.length)} · ${tr('{n} cevaplı', { n: ans })} · ${nPages(pc)}` : '';
}

/* ---------------- Genel yenileme ---------------- */
function renderAll() {
  const has = S.docs.length > 0;
  $('welcome').style.display = has || S.ws === 'layout' ? 'none' : '';
  $('emptyLayout').hidden = !(S.ws === 'layout' && !S.questions.length);
  renderToolbar(); renderOpts(); renderTabs(); renderOverlays(); renderQList(); renderProps(); syncSettingsUI(); updateStatus();
  syncButtons();
}
function refresh() {
  renderOverlays(); renderQList(); renderProps(); renderOpts(); syncSettingsUI();
  syncButtons();
  if ($('p-thumbs').classList.contains('on')) updateThumbCounts();
  scheduleLayout(); updateStatus();
}
function syncButtons() {
  $('btnExport').disabled = !S.questions.length;
  $('btnUndo').disabled = !canUndo(); $('btnRedo').disabled = !canRedo();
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
function doUndo() { if (undo()) { refresh(); status(tr('Geri alındı')); } }
function doRedo() { if (redo()) { refresh(); status(tr('Yinelendi')); } }
function delSel() {
  const i = qIndex(S.sel); if (i < 0) return;
  S.questions.splice(i, 1);
  S.sel = S.questions[Math.min(i, S.questions.length - 1)]?.id || null;
  changed(); undoToast(tr('Soru silindi'));
}
function moveSel(d) {
  const i = qIndex(S.sel), j = i + d;
  if (i < 0 || j < 0 || j >= S.questions.length) return;
  [S.questions[i], S.questions[j]] = [S.questions[j], S.questions[i]];
  changed();
}
function sortQuestions() { S.questions.sort((a, b) => srcKey(a) - srcKey(b)); changed(); undoToast(tr('Sorular kaynak sırasına dizildi')); }
function shuffleQuestions() {
  const a = S.questions;
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  changed(); undoToast(tr('Sorular karıştırıldı'));
}
async function clearAll() {
  if (!(await confirmBox(tr('Tüm soruları temizle'), tr('{n} soru testten kaldırılacak. Ctrl+Z ile geri alabilirsiniz.', { n: S.questions.length }), tr('Temizle'), true))) return;
  S.questions = []; S.sel = null; changed();
}
function clearMasks() {
  const n = S.masks.filter(m => m.docId === S.active).length;
  if (!n) { toast(tr('Bu belgede silgi alanı yok.')); return; }
  S.masks = S.masks.filter(m => m.docId !== S.active); S.questions.forEach(ensureImg); changed(); undoToast(tr('{n} silgi alanı kaldırıldı', { n }));
}
async function detect(all) {
  const doc = activeDoc(); if (!doc) return;
  if (S.ws !== 'crop') setWS('crop');
  const pages = all ? doc.pages.map((_, i) => i) : [visiblePage()];
  let added = 0;
  const run = async (onProgress, cancelled) => {
    for (const [i, n] of pages.entries()) {
      if (cancelled?.()) break;
      status(tr('Sayfa {n} analiz ediliyor…', { n: n + 1 }));
      for (const r of await detectRects(doc, n)) { await addQuestion(doc, n, r, { srcNum: r.srcNum, trim: false }); added++; }
      onProgress?.((i + 1) / pages.length);
    }
  };
  if (pages.length > 1) await withProgress(tr('Sorular algılanıyor…'), run, true);
  else await run();
  if (added) { changed(); toast(tr('{n} soru algılandı. Kontrol edip gerekirse düzeltin.', { n: added }), 'ok', 3600); }
  else toast(tr('Yeni soru bulunamadı. Toleransı değiştirip tekrar deneyin ya da elle kırpın.'), '', 3600);
}
async function importKey() {
  if (!S.questions.length) { toast(tr('Önce soru ekleyin.')); return; }
  const r = await readAnswerKey();
  if (!r.found) { toast(tr('PDF\'te cevap anahtarı bulunamadı.'), 'err'); return; }
  changed(); toast(tr('Cevap anahtarı okundu: {a}/{b} soru işaretlendi.', { a: r.hits, b: S.questions.length }), 'ok', 3600);
}
function setAnswer(a) {
  const q = qById(S.sel); if (!q) return;
  if (LETTERS.indexOf(a) >= S.settings.choices) return;
  q.answer = a; changed();
  const i = qIndex(q.id);
  if (a && i < S.questions.length - 1) { select(S.questions[i + 1].id); scrollToQ(qById(S.sel)); }
}

function showOpened() {
  setWS('crop', true);
  requestAnimationFrame(() => { fitZoom(); gotoPage(0); });
}
async function openFiles(files) {
  const list = [...files];
  let opened = false;
  for (const f of list) {
    if (/\.(json|tcraft)$/i.test(f.name)) { await openProjectFile(f); return; }
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) { toast(tr('{f}: PDF değil', { f: f.name }), 'err'); continue; }
    try {
      status(tr('{f} açılıyor…', { f: f.name }));
      const bytes = new Uint8Array(await f.arrayBuffer());
      const doc = await loadPdf(bytes, f.name);
      S.active = doc.id; opened = true;
      if (!Hist.stack.length) commit();
      toast(tr('{f} açıldı', { f: f.name }) + ' · ' + nPages(doc.pages.length), 'ok');
    } catch (e) { console.error(e); toast(tr('{f} açılamadı: {e}', { f: f.name, e: e.message }), 'err', 4000); }
  }
  if (opened) showOpened();
}
async function closeDoc(id) {
  const d = docById(id); if (!d) return;
  const n = S.questions.filter(q => q.docId === id).length;
  if (n && !(await confirmBox(tr('Belgeyi kapat'), tr('{f} kapatılırsa bu belgeden kırpılan {n} soru da kaldırılır. Bu işlem geri alınamaz.', { f: d.name, n }), tr('Kapat'), true))) return;
  S.questions = S.questions.filter(q => q.docId !== id);
  S.masks = S.masks.filter(m => m.docId !== id);
  S.docs = S.docs.filter(x => x !== d);
  if (!qById(S.sel)) S.sel = null;
  d.pdf.destroy(); dropDocCaches(id); scrolls.delete(id);
  for (const k of [...thumbCache.keys()]) if (k.startsWith(id + '|')) thumbCache.delete(k);
  Hist.stack = []; Hist.i = -1; commit();
  if (S.active === id) S.active = S.docs[0]?.id || null;
  if (!S.docs.length) showEmpty(); else setWS(S.ws, true);
  refresh();
}
function showEmpty() {
  S.ws = 'crop'; viewKey = null; S._pages = null; scrolls.clear();
  pagesCrop.innerHTML = ''; pagesLayout.innerHTML = '';
  pagesCrop.style.display = ''; pagesLayout.style.display = 'none';
  renderAll(); renderThumbs(); scheduleLayout(); updatePageNav();
}
const confirmReplace = () => !S.questions.length ||
  confirmBox(tr('Mevcut çalışma kapatılsın mı?'), tr('{n} soruluk mevcut test kapatılacak. Saklamak istiyorsanız önce projeyi kaydedin.', { n: S.questions.length }), tr('Devam Et'), true);
async function newProject() {
  if (!(await confirmReplace())) return;
  S.docs.forEach(d => d.pdf.destroy());
  resetState(); thumbCache.clear();
  showEmpty();
  await autosaveClear().catch(console.error);
  $('resume').hidden = true;
  status(tr('Hazır'));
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
  toast(tr('Proje kaydedildi'), 'ok');
}
async function openProjectFile(f) {
  if (!(await confirmReplace())) return;
  try {
    status(tr('Proje açılıyor…'));
    await loadProject(await f.text());
    scrolls.clear(); viewKey = null; thumbCache.clear();
    if (S.docs.length) showOpened(); else showEmpty();
    toast(tr('Proje açıldı') + ' · ' + nQ(S.questions.length), 'ok');
  } catch (e) { console.error(e); toast(tr('Proje açılamadı: {e}', { e: e.message }), 'err', 4000); }
}
async function exportDialog() {
  if (!S.questions.length) { toast(tr('Testte soru yok.')); return; }
  const missing = S.questions.filter(q => !q.answer).length;
  const v = await modal(tr('PDF olarak dışa aktar'), `
    <label>${tr('Dosya adı')}<input type="text" id="exName" value="${esc(slug(S.settings.title))}.pdf"></label>
    <label>${tr('Kalite')}<select id="exDpi"><option value="150">${tr('Standart (150 dpi) — küçük dosya')}</option><option value="200" selected>${tr('Yüksek (200 dpi)')}</option><option value="300">${tr('Baskı (300 dpi)')}</option></select></label>
    <div style="color:var(--ink2)">${nQ(S.questions.length)} · ${nPages(testLayout().length)}${missing && S.settings.answerKey ? ` · <b style="color:#f0b43c">${tr('{n} sorunun cevabı işaretli değil', { n: missing })}</b>` : ''}</div>`,
    [{ label: tr('İptal'), value: null }, { label: tr('Yazdır'), value: 'print' }, { label: tr('PDF İndir'), cls: 'primary', value: 'pdf' }]);
  if (!v) return;
  if (v === 'print') return doPrint();
  const name = (document.getElementById('exName')?.value || 'test.pdf').replace(/(\.pdf)?$/i, '.pdf');
  const dpi = +(document.getElementById('exDpi')?.value || 200);
  await withProgress(tr('PDF oluşturuluyor…'), p => exportPdf(name, dpi, p)).then(n => n && toast(tr('{f} kaydedildi', { f: name }) + ' · ' + nPages(n), 'ok', 3200));
}
async function doPrint() {
  if (!S.questions.length) return;
  await withProgress(tr('Yazdırma hazırlanıyor…'), p => printTest(p));
}
async function withProgress(title, fn, cancellable) {
  let stop = false;
  $('modal').innerHTML = `<h2>${esc(title)}</h2><div class="mb"><div class="bar"><i id="pgBar"></i></div><div id="pgTxt" style="color:var(--ink2)">${tr('Hazırlanıyor…')}</div></div>${cancellable ? `<div class="mf"><button class="btn" id="pgStop">${tr('Durdur')}</button></div>` : ''}`;
  if (cancellable) $('pgStop').onclick = e => { stop = true; e.target.disabled = true; };
  $('modalWrap').hidden = false;
  try {
    return await fn(p => { $('pgBar').style.width = Math.round(p * 100) + '%'; $('pgTxt').textContent = pctText(p * 100); }, () => stop);
  } catch (e) { console.error(e); toast(tr('Hata: {e}', { e: e.message }), 'err', 4000); }
  finally { $('modalWrap').hidden = true; }
}
function showKeys() {
  const rows = [
    ['V / M / W / E', tr('Seçim · Soru Kırp · Sihirli Seçim · Silgi')], ['H / Z', tr('El · Yakınlaştır')], [tr('Boşluk (basılı)'), tr('Geçici El aracı')],
    ['1 – 5', tr('Seçili soruya A–E cevabını ver ve sonrakine geç')], ['0', tr('Cevabı temizle')], ['↑ / ↓', tr('Önceki / sonraki soru')],
    ['Alt+↑ / Alt+↓', tr('Soruyu yukarı / aşağı taşı')], ['Del', tr('Soruyu sil')], ['Ctrl+Z / Ctrl+Shift+Z', tr('Geri al / yinele')],
    ['Ctrl+D / Ctrl+Shift+D', tr('Bu sayfada / tümünde soruları algıla')], ['Ctrl+K', tr('Cevap anahtarını PDF\'ten oku')],
    ['Ctrl+ + / − / 0 / 1', tr('Yakınlaştır · uzaklaştır · sığdır · gerçek boyut')], [tr('Ctrl+tekerlek'), tr('İmleç noktasına yakınlaştır')],
    ['F1 / F2', tr('Kırp / Düzen çalışma alanı')], ['F4', tr('Panelleri gizle/göster')], ['Ctrl+O / S / E / P', tr('Aç · Kaydet · Dışa aktar · Yazdır')],
    ['PgUp / PgDn', tr('Önceki / sonraki sayfa')], ['Alt+W', tr('Etkin Belgeyi Kapat')],
  ];
  modal(tr('Klavye Kısayolları'), `<table>${rows.map(r => `<tr><td><kbd>${esc(r[0])}</kbd></td><td>${esc(r[1])}</td></tr>`).join('')}</table>`, [{ label: tr('Kapat'), cls: 'primary' }]);
}

/* ---------------- Klavye ---------------- */
document.addEventListener('keydown', e => {
  if (!$('modalWrap').hidden) return;
  if (openMenu !== null) { menuKey(e); return; }
  const tag = e.target.tagName, typing = (tag === 'INPUT' && !/checkbox|range|color/.test(e.target.type)) || tag === 'TEXTAREA' || tag === 'SELECT';
  if (typing) { if (e.key === 'Escape') e.target.blur(); return; }
  // Türkçe klavyede [ ve ] AltGr ile yazılır; AltGr, Windows'ta Ctrl+Alt olarak gelir
  const mod = (e.ctrlKey || e.metaKey) && !e.altKey && !e.getModifierState('AltGraph'), k = e.key.toLowerCase();
  if (mod) {
    const map = {
      o: () => $('fileIn').click(), s: saveProject, e: exportDialog, p: doPrint,
      z: () => e.shiftKey ? doRedo() : doUndo(), y: doRedo, d: () => detect(e.shiftKey), k: importKey,
      '=': () => zoomBy(1.25), '+': () => zoomBy(1.25), '-': () => zoomBy(0.8), '0': fitZoom, '1': () => setZoom(1),
    };
    if (map[k]) { e.preventDefault(); map[k](); }
    return;
  }
  if (e.altKey && !e.ctrlKey) {
    if (e.code === 'KeyW') { e.preventDefault(); S.active && closeDoc(S.active); return; }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); moveSel(e.key === 'ArrowUp' ? -1 : 1); return; }
  }
  // Klavyeyle odaklanmış düğme ve onay kutularında Boşluk kendi işini yapsın
  if (e.key === ' ' && e.target.matches('button:focus-visible,input[type=checkbox]:focus-visible')) return;
  if (tag === 'INPUT' && e.target.type === 'range' && /^(Arrow|Page)/.test(e.key)) return;
  if (e.key === ' ') { if (!spaceHand) { spaceHand = true; vp.classList.add('spacehand'); } e.preventDefault(); return; }
  if (e.key === 'F1') { e.preventDefault(); setWS('crop'); return; }
  if (e.key === 'F2') { e.preventDefault(); setWS('layout'); return; }
  if (e.key === 'F4') { e.preventDefault(); togglePanels(); return; }
  if (e.key === 'PageUp' || e.key === 'PageDown') { e.preventDefault(); gotoPage(visiblePage() + (e.key === 'PageUp' ? -1 : 1)); return; }
  if (e.key === 'Escape') { select(null); return; }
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
$('btnUndo').onclick = doUndo;
$('btnRedo').onclick = doRedo;
$('btnPanels').onclick = togglePanels;
$('smallClose').onclick = () => $('smallScreen').remove();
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
window.addEventListener('beforeunload', e => { if (S.questions.length && !(Auto.clean && !Auto.running)) { autosaveNow(); e.preventDefault(); e.returnValue = ''; } });

/* ---------------- Dil ---------------- */
function localizeStatic() {
  document.documentElement.lang = LANG;
  document.title = 'TestCrafter — ' + tr('PDF\'ten soru kırpma ve test oluşturma');
  // index.html'deki Türkçe metin çeviri anahtarıdır; ilk geçişte saklanır
  document.querySelectorAll('[data-i18n]').forEach(el => { el._k ??= el.innerHTML.trim(); el.innerHTML = tr(el._k); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el._kt ??= el.title; el.title = tr(el._kt);
    if (el.matches('button,input,select')) el.setAttribute('aria-label', el.title);
  });
  $('setKeyT').placeholder = tr('CEVAP ANAHTARI');
  $('langSel').value = LANG;
}
function setLang(l) {
  if (l === LANG) return;
  const before = defaultSettings();
  saveLang(l);
  // Kullanıcı değiştirmediyse varsayılan başlıklar da yeni dile geçer
  const after = defaultSettings(), dirty = ['title', 'subtitle'].filter(k => S.settings[k] === before[k]);
  dirty.forEach(k => { S.settings[k] = after[k]; });
  if (dirty.length && Hist.stack.length) commit();
  localizeStatic(); renderMenus();
  document.querySelectorAll('#pagesCrop .lbl').forEach((el, i) => { el.textContent = tr('Sayfa {n}', { n: i + 1 }); });
  renderAll(); renderThumbs(); showResume(); scheduleLayout();
  status(tr('Hazır'));
}
$('langSel').innerHTML = Object.entries(LANGS).map(([id, l]) => `<option value="${id}">${l}</option>`).join('');
$('langSel').addEventListener('change', e => { setLang(e.target.value); e.target.blur(); });

/* ---------------- Otomatik kayıt ve kaldığı yerden devam ---------------- */
Auto.onState = st => {
  const el = $('stSave');
  el.className = st === 'failed' ? 'bad' : '';
  el.textContent = st === 'saved' ? tr('Otomatik kaydedildi') : st === 'failed' ? tr('Otomatik kayıt yapılamadı — projeyi kaydedin') : '';
};
let resumable = null;
function showResume() {
  $('resume').hidden = !resumable;
  if (!resumable) return;
  const o = resumable;
  $('resumeInfo').textContent = [nQ(o.questions.length), o.docs.map(d => d.name).join(', '), new Date(o.ts).toLocaleString(LANG, { dateStyle: 'medium', timeStyle: 'short' })].join(' · ');
}
$('btnResume').onclick = async () => {
  try {
    status(tr('Proje açılıyor…'));
    await autosaveRestore();
    resumable = null; showResume();
    if (S.docs.length) showOpened();
    toast(tr('Kaldığınız yerden devam ediyorsunuz') + ' · ' + nQ(S.questions.length), 'ok');
  } catch (e) { console.error(e); toast(tr('Proje açılamadı: {e}', { e: e.message }), 'err', 4000); }
};
$('btnForget').onclick = async () => { await autosaveClear().catch(console.error); resumable = null; showResume(); };

askPassword = async (name, wrong) => {
  const ok = await modal(tr('Parola korumalı PDF'), `<label>${esc(wrong ? tr('Parola yanlış, tekrar deneyin.') : tr('{f} için parola', { f: name }))}<input type="password" id="pdfPw" autocomplete="off"></label>`,
    [{ label: tr('İptal'), value: null }, { label: tr('Aç'), cls: 'primary', value: true }]);
  return ok ? $('pdfPw').value : null;
};

/* ---------------- Başlat ---------------- */
localizeStatic();
renderMenus();
if (store.get('tc.nodock')) document.body.classList.add('nodock');
pagesLayout.style.display = 'none';
renderAll();
updatePageNav();
autosavePeek().then(o => { if (o && !S.docs.length) { resumable = o; showResume(); } }).catch(console.error);
if (!window.pdfjsLib) toast(tr('PDF kütüphanesi yüklenemedi. Sayfayı yenileyin.'), 'err', 8000);

// Beklenmeyen hataları kullanıcıya göster
window.addEventListener('error', e => { console.error(e.error || e.message); toast(tr('Beklenmeyen bir hata oluştu: {e}', { e: e.message || '?' }), 'err', 5000); });
window.addEventListener('unhandledrejection', e => { console.error(e.reason); toast(tr('İşlem tamamlanamadı: {e}', { e: e.reason?.message || e.reason || '?' }), 'err', 5000); });
}
