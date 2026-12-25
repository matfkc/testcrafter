'use strict';
/* TestCrafter — çekirdek: durum, PDF yükleme, kırpma, analiz, geçmiş */

const PT2MM = 25.4 / 72;
const RS = 3;                 // kırpma çözünürlüğü (pt başına piksel ≈ 216 dpi)
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const uid = (p = 'q') => p + Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = v => Math.round(v * 10) / 10;

const PDFJS = new URL('vendor/pdfjs/', document.baseURI).href;
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';

const defaultSettings = () => ({
  title: tr('YENİ TEST'),
  subtitle: tr('Kolay gelsin.'),
  keyTitle: '',        // boşsa arayüz dilindeki "CEVAP ANAHTARI"
  accent: '#f5821f',
  cols: 2,
  perCol: 2,
  gap: 10,
  startNum: 1,
  choices: 5,
  answerKey: true,
  keyNewCol: true,
  pageNums: true,
});

const S = {
  docs: [],            // {id,name,pdf,bytes,pages:[{w,h}],text:{}}
  active: null,        // etkin belge id
  questions: [],       // {id,docId,page,x,y,w,h,answer,scale,brk,srcNum}
  masks: [],           // {id,docId,page,x,y,w,h}
  sel: null,
  tool: 'crop',
  ws: 'crop',
  zoom: 1,
  zoomL: 1,
  settings: defaultSettings(),
  opts: { autoTrim: true, hideNums: true, pad: 4, tol: 14 },
};

const docById = id => S.docs.find(d => d.id === id);
const activeDoc = () => docById(S.active);
const qById = id => S.questions.find(q => q.id === id);
const qIndex = id => S.questions.findIndex(q => q.id === id);
const qNum = q => S.settings.startNum + S.questions.indexOf(q);

/* ---------------- PDF ---------------- */
let askPassword = async () => null;   // (ad, yanlışMı) => parola | null

async function parsePdf(bytes, name, id) {
  // isEvalSupported:false — PDF.js 3.x'te kötü amaçlı yazı tipiyle kod çalıştırmayı engeller (CVE-2024-4367)
  const task = pdfjsLib.getDocument({ data: bytes.slice(), isEvalSupported: false, standardFontDataUrl: PDFJS + 'standard_fonts/' });
  let cancelled = false;
  task.onPassword = async (give, reason) => {
    const pw = await askPassword(name, reason === pdfjsLib.PasswordResponses.INCORRECT_PASSWORD);
    if (pw === null) { cancelled = true; task.destroy(); } else give(pw);
  };
  let pdf;
  try { pdf = await task.promise; }
  catch (e) {
    if (cancelled) throw new Error(tr('Parola girilmedi.'));
    if (e.name === 'InvalidPDFException') throw new Error(tr('Dosya bozuk ya da geçerli bir PDF değil.'));
    throw e;
  }
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    const v = p.getViewport({ scale: 1 });
    pages.push({ w: v.width, h: v.height });
  }
  return { id: id || uid('d'), name, pdf, bytes, pages, text: {} };
}
async function loadPdf(bytes, name) {
  const doc = await parsePdf(bytes, name);
  S.docs.push(doc);
  return doc;
}
function dropDocCaches(id) {
  for (const c of [pcCache, anCache, imgCache]) for (const k of [...c.keys()]) if (k.startsWith(id + '|')) c.delete(k);
}

// Yüksek çözünürlüklü sayfa önbelleği (LRU)
const pcCache = new Map();
function getPageCanvas(doc, n) {
  const k = doc.id + '|' + n;
  if (pcCache.has(k)) { const v = pcCache.get(k); pcCache.delete(k); pcCache.set(k, v); return v; }
  const pr = (async () => {
    const p = await doc.pdf.getPage(n + 1);
    const v = p.getViewport({ scale: RS });
    const c = document.createElement('canvas');
    c.width = Math.ceil(v.width); c.height = Math.ceil(v.height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    await p.render({ canvasContext: ctx, viewport: v }).promise;
    return c;
  })();
  pcCache.set(k, pr);
  while (pcCache.size > 5) pcCache.delete(pcCache.keys().next().value);
  return pr;
}

// Metin katmanı (pt cinsinden, sol-üst orijin)
async function getText(doc, n) {
  if (doc.text[n]) return doc.text[n];
  const p = await doc.pdf.getPage(n + 1);
  const v = p.getViewport({ scale: 1 });
  const tc = await p.getTextContent();
  const items = [];
  for (const it of tc.items) {
    if (!it.str || !it.str.trim()) continue;
    const t = pdfjsLib.Util.transform(v.transform, it.transform);
    const fh = Math.hypot(t[2], t[3]) || 10;
    items.push({ s: it.str, x: t[4], y: t[5] - fh * 0.85, w: it.width || fh * it.str.length * 0.5, h: fh });
  }
  return (doc.text[n] = items);
}

const measureCtx = document.createElement('canvas').getContext('2d');
function textRatio(part, whole) {
  measureCtx.font = '20px Arial, sans-serif';
  return measureCtx.measureText(part).width / (measureCtx.measureText(whole).width || 1);
}

// "12." / "12)" gibi soru numarası etiketleri
async function numItems(doc, n) {
  const items = await getText(doc, n);
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const it = items[i], s = it.s.trim();
    let m = s.match(/^(\d{1,3})\s*[.)]$/);
    if (m) { out.push({ num: +m[1], x: it.x, y: it.y, w: it.w, h: it.h }); continue; }
    m = s.match(/^(\d{1,3})$/);
    const nx = items[i + 1];
    // "12. Aşağıdakilerden…" — numara ile metin aynı parçadaysa numaranın genişliğini oranla
    const joined = s.match(/^(\d{1,3})\s*[.)](?=\s+\S)/);
    if (joined) { out.push({ num: +joined[1], x: it.x, y: it.y, w: it.w * textRatio(joined[0], s), h: it.h }); continue; }
    if (m && nx && /^[.)]/.test(nx.s.trim()) && Math.abs(nx.y - it.y) < 4 && nx.x - (it.x + it.w) < 4) {
      out.push({ num: +m[1], x: it.x, y: it.y, w: nx.x + nx.w - it.x, h: it.h });
    }
  }
  return out;
}

async function findNumItem(doc, n, r) {
  const nums = await numItems(doc, n);
  let best = null, bd = 1e9;
  for (const it of nums) {
    if (it.y < r.y - 14 || it.y > r.y + 40) continue;
    if (it.x < r.x - 70 || it.x > r.x + r.w * 0.3) continue;
    const d = Math.abs(it.y - r.y) + Math.abs(it.x - r.x) * 0.5;
    if (d < bd) { bd = d; best = it; }
  }
  return best;
}
const findNum = async (doc, n, r) => (await findNumItem(doc, n, r))?.num ?? null;

/* ---------------- Görüntü yardımcıları ---------------- */
function contentBBox(c, th = 232) {
  const { width: W, height: H } = c;
  const d = c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) {
    let row = y * W * 4;
    for (let x = 0; x < W; x++, row += 4) {
      if (d[row] * 0.299 + d[row + 1] * 0.587 + d[row + 2] * 0.114 < th) {
        if (x < x0) x0 = x; if (x > x1) x1 = x;
        if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

const masksFor = (docId, page, r) => S.masks.filter(m => m.docId === docId && m.page === page &&
  m.x < r.x + r.w && m.x + m.w > r.x && m.y < r.y + r.h && m.y + m.h > r.y);

async function trimRect(doc, n, r) {
  const pc = await getPageCanvas(doc, n);
  const P = doc.pages[n];
  r = clipRect(r, P);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(r.w * RS)); c.height = Math.max(1, Math.round(r.h * RS));
  const ctx = c.getContext('2d');
  ctx.drawImage(pc, r.x * RS, r.y * RS, r.w * RS, r.h * RS, 0, 0, c.width, c.height);
  ctx.fillStyle = '#fff';
  for (const m of masksFor(doc.id, n, r)) ctx.fillRect((m.x - r.x) * RS, (m.y - r.y) * RS, m.w * RS, m.h * RS);
  const b = contentBBox(c);
  if (!b) return null;
  const pad = S.opts.pad;
  return clipRect({ x: r.x + b.x / RS - pad, y: r.y + b.y / RS - pad, w: b.w / RS + pad * 2, h: b.h / RS + pad * 2 }, P);
}

function clipRect(r, P) {
  const x = clamp(r.x, 0, P.w), y = clamp(r.y, 0, P.h);
  return { x, y, w: clamp(r.x + r.w, 0, P.w) - x, h: clamp(r.y + r.h, 0, P.h) - y };
}

/* ---------------- Kırpılmış soru görselleri ---------------- */
const imgCache = new Map();   // sig -> {canvas,wPt,hPt,thumb}
const imgPending = new Map();
let onImgReady = () => {};

function sigOf(q) {
  const ms = masksFor(q.docId, q.page, q).map(m => [r1(m.x), r1(m.y), r1(m.w), r1(m.h)].join(',')).join(';');
  const o = S.opts;
  return [q.docId, q.page, r1(q.x), r1(q.y), r1(q.w), r1(q.h), ms, +o.hideNums, +o.autoTrim, o.pad].join('|');
}
const imgOf = q => imgCache.get(sigOf(q));

function ensureImg(q) {
  const sig = sigOf(q);
  if (imgCache.has(sig)) return Promise.resolve(imgCache.get(sig));
  if (imgPending.has(sig)) return imgPending.get(sig);
  const snap = { ...q };
  const pr = limitRender(() => renderCrop(snap)).then(e => { imgCache.set(sig, e); imgPending.delete(sig); pruneImgs(); onImgReady(q); return e; })
    .catch(err => { imgPending.delete(sig); console.error(err); });
  imgPending.set(sig, pr);
  return pr;
}

// Aynı anda en çok 3 kırpma: büyük projelerde bellek şişmesini önler
let rendering = 0;
const renderQueue = [];
async function limitRender(fn) {
  if (rendering >= 3) await new Promise(r => renderQueue.push(r)); else rendering++;
  try { return await fn(); }
  finally { const next = renderQueue.shift(); if (next) next(); else rendering--; }
}
function pruneImgs() {
  if (imgCache.size <= S.questions.length + 80) return;
  const used = new Set(S.questions.map(sigOf));
  for (const k of [...imgCache.keys()]) {
    if (imgCache.size <= S.questions.length + 40) break;
    if (!used.has(k)) imgCache.delete(k);
  }
}

async function renderCrop(q) {
  const doc = docById(q.docId);
  const pc = await getPageCanvas(doc, q.page);
  let c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(q.w * RS)); c.height = Math.max(1, Math.round(q.h * RS));
  let ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(pc, q.x * RS, q.y * RS, q.w * RS, q.h * RS, 0, 0, c.width, c.height);
  for (const m of masksFor(q.docId, q.page, q)) ctx.fillRect((m.x - q.x) * RS, (m.y - q.y) * RS, m.w * RS, m.h * RS);
  if (S.opts.hideNums) {
    // Yalnızca sorunun kendi numarasını gizle; metindeki "2. Dünya Savaşı" gibi satırlara dokunma
    const it = await findNumItem(doc, q.page, q);
    if (it && it.x >= q.x - 2 && it.y >= q.y - 4) {
      ctx.fillRect((it.x - q.x - 1.5) * RS, (it.y - q.y - 2) * RS, (it.w + 2) * RS, (it.h + 4) * RS);
    }
  }
  if (S.opts.autoTrim) {
    const b = contentBBox(c);
    if (b) {
      const pad = Math.round(2 * RS);
      const t = document.createElement('canvas');
      t.width = b.w + pad * 2; t.height = b.h + pad * 2;
      const tx = t.getContext('2d');
      tx.fillStyle = '#fff'; tx.fillRect(0, 0, t.width, t.height);
      tx.drawImage(c, b.x, b.y, b.w, b.h, pad, pad, b.w, b.h);
      c = t;
    }
  }
  const th = document.createElement('canvas');
  const ts = Math.min(1, 240 / c.width, 160 / c.height);
  th.width = Math.max(1, Math.round(c.width * ts)); th.height = Math.max(1, Math.round(c.height * ts));
  th.getContext('2d').drawImage(c, 0, 0, th.width, th.height);
  return { canvas: c, wPt: c.width / RS, hPt: c.height / RS, thumb: th.toDataURL('image/png') };
}

/* ---------------- Sayfa analizi (sihirli seçim / otomatik algılama) ---------------- */
const anCache = new Map();
async function analyze(doc, n) {
  const k = doc.id + '|' + n;
  if (anCache.has(k)) return anCache.get(k);
  const pc = await getPageCanvas(doc, n);
  const W = Math.round(doc.pages[n].w), H = Math.round(doc.pages[n].h);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(pc, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  const bin = new Uint8Array(W * H), bar = new Uint8Array(W * H);
  for (let i = 0, j = 0; i < bin.length; i++, j += 4) bin[i] = (d[j] * 0.299 + d[j + 1] * 0.587 + d[j + 2] * 0.114) < 215 ? 1 : 0;
  // Uzun yatay/dikey çizgileri (sütun ayracı, üst-alt bilgi) kaldır, bariyer yap
  const ms = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    let s = -1;
    for (let x = 0; x <= W; x++) {
      const on = x < W && bin[y * W + x];
      if (on && s < 0) s = x;
      if (!on && s >= 0) { if (x - s > W * 0.3) for (let k2 = s; k2 < x; k2++) ms[y * W + k2] = 1; s = -1; }
    }
  }
  for (let x = 0; x < W; x++) {
    let s = -1;
    for (let y = 0; y <= H; y++) {
      const on = y < H && bin[y * W + x];
      if (on && s < 0) s = y;
      if (!on && s >= 0) { if (y - s > H * 0.3) for (let k2 = s; k2 < y; k2++) ms[k2 * W + x] = 2; s = -1; }
    }
  }
  // Çizgileri kaldır; bariyeri çizgi uçlarından biraz taşır ki yuvarlak köşeler köprü olmasın
  const EXT = 30;
  for (let i = 0; i < ms.length; i++) {
    if (!ms[i]) continue;
    bin[i] = 0;
    const x = i % W, y = (i / W) | 0, hzl = ms[i] === 1;
    const endH = hzl && (x === 0 || ms[i - 1] !== 1 || x === W - 1 || ms[i + 1] !== 1);
    const endV = !hzl && (y === 0 || ms[i - W] !== 2 || y === H - 1 || ms[i + W] !== 2);
    const ex = endH ? EXT : 2, ey = endV ? EXT : 2;
    for (let dy = -ey; dy <= ey; dy++) for (let dx = -ex; dx <= ex; dx++) {
      if (hzl && Math.abs(dy) > 2) continue;
      if (!hzl && Math.abs(dx) > 2) continue;
      const xx = x + dx, yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < W && yy < H) bar[yy * W + xx] = 1;
    }
  }
  const an = { W, H, bin, bar, lab: {} };
  anCache.set(k, an);
  while (anCache.size > 6) anCache.delete(anCache.keys().next().value);
  return an;
}

function components(an, tol) {
  if (an.lab[tol]) return an.lab[tol];
  const { W, H, bin, bar } = an, r = tol;
  const hz = new Uint8Array(W * H), v = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    let cnt = 0; const o = y * W;
    for (let x = 0; x < Math.min(r, W); x++) cnt += bin[o + x];
    for (let x = 0; x < W; x++) {
      if (x + r < W) cnt += bin[o + x + r];
      if (x - r - 1 >= 0) cnt -= bin[o + x - r - 1];
      hz[o + x] = cnt > 0 ? 1 : 0;
    }
  }
  for (let x = 0; x < W; x++) {
    let cnt = 0;
    for (let y = 0; y < Math.min(r, H); y++) cnt += hz[y * W + x];
    for (let y = 0; y < H; y++) {
      if (y + r < H) cnt += hz[(y + r) * W + x];
      if (y - r - 1 >= 0) cnt -= hz[(y - r - 1) * W + x];
      v[y * W + x] = cnt > 0 && !bar[y * W + x] ? 1 : 0;
    }
  }
  const lab = new Int32Array(W * H), comps = [], st = new Int32Array(W * H);
  for (let i = 0; i < v.length; i++) {
    if (!v[i] || lab[i]) continue;
    const id = comps.length + 1;
    let sp = 0, x0 = W, y0 = H, x1 = -1, y1 = -1, n = 0;
    st[sp++] = i; lab[i] = id;
    while (sp) {
      const j = st[--sp], x = j % W, y = (j / W) | 0;
      if (bin[j]) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x > 0 && v[j - 1] && !lab[j - 1]) { lab[j - 1] = id; st[sp++] = j - 1; }
      if (x < W - 1 && v[j + 1] && !lab[j + 1]) { lab[j + 1] = id; st[sp++] = j + 1; }
      if (y > 0 && v[j - W] && !lab[j - W]) { lab[j - W] = id; st[sp++] = j - W; }
      if (y < H - 1 && v[j + W] && !lab[j + W]) { lab[j + W] = id; st[sp++] = j + W; }
    }
    comps.push(n ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, n } : null);
  }
  return (an.lab[tol] = { lab, comps });
}

const KEY_RE = /CEVAP\s*ANAHTAR|ANSWER\s*KEY/i;

async function magicRect(doc, n, pt) {
  const an = await analyze(doc, n);
  const { lab, comps } = components(an, S.opts.tol);
  const W = an.W, H = an.H;
  let x = clamp(Math.round(pt.x), 0, W - 1), y = clamp(Math.round(pt.y), 0, H - 1);
  let id = lab[y * W + x];
  for (let rad = 1; !id && rad < 40; rad++) {
    for (let k = -rad; k <= rad && !id; k++) {
      for (const [xx, yy] of [[x + k, y - rad], [x + k, y + rad], [x - rad, y + k], [x + rad, y + k]]) {
        if (xx >= 0 && yy >= 0 && xx < W && yy < H && lab[yy * W + xx]) { id = lab[yy * W + xx]; break; }
      }
    }
  }
  const c = id && comps[id - 1];
  if (!c) return null;
  const p = S.opts.pad;
  return clipRect({ x: c.x - p, y: c.y - p, w: c.w + p * 2, h: c.h + p * 2 }, doc.pages[n]);
}

async function detectRects(doc, n) {
  const an = await analyze(doc, n);
  const { comps } = components(an, S.opts.tol);
  const P = doc.pages[n];
  let cands = comps.filter(c => c && c.w > 40 && c.h > 14 && c.n > 40);
  const nums = await numItems(doc, n);
  if (nums.length) {
    const words = await getText(doc, n);
    const inside = (it, c) => it.x >= c.x - 2 && it.x <= c.x + c.w && it.y >= c.y - 2 && it.y <= c.y + c.h;
    // Cevap anahtarı tablosu gibi çok sayıda numara içeren blokları ele
    cands = cands.filter(c => nums.filter(it => inside(it, c)).length < 5 && !words.some(w => inside(w, c) && KEY_RE.test(w.s)));
    // "9. Sınıf Deneme" gibi başlıklar da numaraya benzer: sayfada ardışığı olan numarayı yeğle
    const leading = c => nums.filter(it => it.y >= c.y - 14 && it.y <= c.y + 60 && it.x >= c.x - 80 && it.x <= c.x + c.w * 0.3)
      .sort((a, b) => Math.abs(a.y - c.y) - Math.abs(b.y - c.y));
    const pool = new Set(cands.flatMap(leading).map(it => it.num));
    const numbered = cands.map(c => {
      const hits = leading(c);
      const hit = hits.find(it => pool.has(it.num + 1) || pool.has(it.num - 1)) || hits.find(it => it.y <= c.y + 30);
      if (!hit) return null;
      const cut = hit.y > c.y + 14 ? hit.y - 2 - c.y : 0;   // numaranın üstündeki başlığı dışarıda bırak
      return { ...c, y: c.y + cut, h: c.h - cut, srcNum: hit.num };
    }).filter(Boolean);
    if (numbered.length) cands = numbered;
  }
  const p = S.opts.pad;
  const out = cands.map(c => ({ ...clipRect({ x: c.x - p, y: c.y - p, w: c.w + p * 2, h: c.h + p * 2 }, P), srcNum: c.srcNum ?? null }));
  const existing = S.questions.filter(q => q.docId === doc.id && q.page === n);
  return out.filter(r => !existing.some(q => overlap(q, r) > 0.4))
    .sort((a, b) => (a.srcNum != null && b.srcNum != null) ? a.srcNum - b.srcNum
      : (colOf(a, P) - colOf(b, P)) || (a.y - b.y));
}

const colOf = (r, P) => (r.x + r.w / 2 > P.w / 2 ? 1 : 0);
function overlap(a, b) {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / Math.min(a.w * a.h, b.w * b.h);
}

/* ---------------- Soru ekleme ---------------- */
function srcKey(q) {
  const di = S.docs.findIndex(d => d.id === q.docId);
  const P = docById(q.docId).pages[q.page];
  return di * 1e7 + q.page * 1e5 + colOf(q, P) * 5e4 + q.y;
}

async function addQuestion(doc, n, r, o = {}) {
  if (S.opts.autoTrim && o.trim !== false) r = (await trimRect(doc, n, r)) || r;
  const q = {
    id: uid(), docId: doc.id, page: n, x: r.x, y: r.y, w: r.w, h: r.h,
    answer: '', scale: 1, brk: '',
    srcNum: o.srcNum !== undefined && o.srcNum !== null ? o.srcNum : await findNum(doc, n, r),
  };
  const k = srcKey(q);
  let at = S.questions.findIndex(x => docById(x.docId) && srcKey(x) > k);
  if (at < 0) at = S.questions.length;
  S.questions.splice(at, 0, q);
  ensureImg(q);
  return q;
}

/* ---------------- Cevap anahtarı okuma ---------------- */
function parseKey(text) {
  const pairs = seg => {
    const m = {};
    for (const x of seg.matchAll(/(?<!\d)(\d{1,3})\s*[.)\-–:]?\s*([A-E])(?![A-Za-zÇĞİÖŞÜçğıöşü])/g)) m[+x[1]] ??= x[2];
    return m;
  };
  const segs = text.split(new RegExp(KEY_RE.source, 'gi')).slice(1).map(pairs);
  // Başlık yoksa yalnızca art arda dizilmiş "1. A 2. C 3. B…" listesine güven
  if (!segs.length) segs.push(pairs((text.match(/(?:\d{1,3}\s*[.)\-–:]?\s*[A-E]\s+){5,}/g) || []).join(' ')));
  // En dolu bölüm önceliklidir; diğerleri yalnızca eksikleri tamamlar
  segs.sort((a, b) => Object.keys(b).length - Object.keys(a).length);
  return Object.assign({}, ...segs.reverse());
}
async function readAnswerKey() {
  let found = 0, hits = 0;
  const allowed = LETTERS.slice(0, S.settings.choices);
  // Her belgenin anahtarı yalnızca kendi sorularına uygulanır
  for (const doc of S.docs) {
    let text = '';
    for (let n = 0; n < doc.pages.length; n++) text += ' ' + (await getText(doc, n)).map(i => i.s).join(' ');
    const map = parseKey(text + ' ');
    found += Object.keys(map).length;
    S.questions.filter(q => q.docId === doc.id).forEach((q, i) => {
      const a = map[q.srcNum ?? i + 1];
      if (allowed.includes(a)) { q.answer = a; hits++; }
    });
  }
  return { found, hits };
}

/* ---------------- Geçmiş (geri al / yinele) ---------------- */
const Hist = { stack: [], i: -1 };
const snapshot = () => JSON.stringify({ q: S.questions, m: S.masks, s: S.settings });
function commit() {
  const s = snapshot();
  if (Hist.stack[Hist.i] === s) return;
  Hist.stack = Hist.stack.slice(0, Hist.i + 1);
  Hist.stack.push(s);
  if (Hist.stack.length > 150) Hist.stack.shift();
  Hist.i = Hist.stack.length - 1;
  autosaveSoon();
}
function restoreSnap(s) {
  const o = JSON.parse(s);
  S.questions = o.q; S.masks = o.m; S.settings = o.s;
  S.questions.forEach(ensureImg);
  if (!qById(S.sel)) S.sel = null;
  autosaveSoon();
}
const canUndo = () => Hist.i > 0;
const canRedo = () => Hist.i < Hist.stack.length - 1;
function undo() { if (canUndo()) { restoreSnap(Hist.stack[--Hist.i]); return true; } return false; }
function redo() { if (canRedo()) { restoreSnap(Hist.stack[++Hist.i]); return true; } return false; }

/* ---------------- Proje dosyası ---------------- */
function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function unb64(str) {
  const s = atob(str), u = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  return u;
}
const projectState = () => structuredClone({ settings: S.settings, opts: S.opts, questions: S.questions, masks: S.masks });
const projectJSON = () => JSON.stringify({
  app: 'TestCrafter', v: 1, ...projectState(),
  docs: S.docs.map(d => ({ id: d.id, name: d.name, data: b64(d.bytes) })),
});
async function loadProject(json) {
  let o;
  try { o = JSON.parse(json); } catch { o = null; }
  if (o?.app !== 'TestCrafter' || !Array.isArray(o.docs)) throw new Error(tr('Bu bir TestCrafter proje dosyası değil.'));
  await applyProject(o, o.docs.map(d => ({ id: d.id, name: d.name, bytes: unb64(d.data) })));
}

/* Proje dosyaları dışarıdan gelebilir: arayüze HTML olarak giren her alan doğrulanır */
const num = (v, a, b, def) => (v !== null && v !== '' && Number.isFinite(+v) ? clamp(+v, a, b) : def);
const oneOf = (v, list, def) => (list.includes(v) ? v : def);
function cleanSettings(o = {}) {
  const d = defaultSettings(), str = (v, def) => (typeof v === 'string' ? v.slice(0, 300) : def), bool = (v, def) => (typeof v === 'boolean' ? v : def);
  return {
    title: str(o.title, d.title), subtitle: str(o.subtitle, d.subtitle), keyTitle: str(o.keyTitle, ''),
    accent: /^#[0-9a-f]{6}$/i.test(o.accent) ? o.accent : d.accent,
    cols: oneOf(o.cols, [1, 2], d.cols), perCol: oneOf(o.perCol, [0, 1, 2, 3], d.perCol), choices: oneOf(o.choices, [3, 4, 5], d.choices),
    gap: num(o.gap, 0, 60, d.gap), startNum: Math.round(num(o.startNum, 1, 999, 1)),
    answerKey: bool(o.answerKey, d.answerKey), keyNewCol: bool(o.keyNewCol, d.keyNewCol), pageNums: bool(o.pageNums, d.pageNums),
  };
}
function cleanRects(list, docs, idMap, prefix) {
  return (Array.isArray(list) ? list : []).flatMap(q => {
    const doc = docs.find(d => d.id === idMap.get(q?.docId)), P = doc?.pages[q.page];
    if (!P) return [];
    const r = clipRect({ x: num(q.x, 0, P.w, 0), y: num(q.y, 0, P.h, 0), w: num(q.w, 1, P.w, 1), h: num(q.h, 1, P.h, 1) }, P);
    if (r.w <= 0 || r.h <= 0) return [];
    return [{ src: q, rect: { id: uid(prefix), docId: doc.id, page: +q.page, ...r } }];
  });
}
async function applyProject(o, files) {
  // Önce her şeyi aç; hata olursa mevcut çalışma bozulmaz
  const docs = [], idMap = new Map();
  for (const f of files) {
    const id = /^d[a-z0-9]{1,12}$/.test(f.id) && !docs.some(d => d.id === f.id) ? f.id : uid('d');
    idMap.set(f.id, id);
    docs.push(await parsePdf(f.bytes, String(f.name || 'PDF'), id));
  }
  resetState();
  S.docs = docs;
  S.settings = cleanSettings(o.settings);
  const p = o.opts || {};
  S.opts = { autoTrim: p.autoTrim !== false, hideNums: p.hideNums !== false, pad: num(p.pad, 0, 30, 4), tol: num(p.tol, 4, 40, 14) };
  S.questions = cleanRects(o.questions, docs, idMap, 'q').map(({ src, rect }) => ({
    ...rect, answer: oneOf(src.answer, LETTERS.slice(0, S.settings.choices), ''), scale: num(src.scale, 0.4, 1.5, 1),
    brk: oneOf(src.brk, ['col', 'page'], ''), srcNum: Number.isInteger(src.srcNum) ? src.srcNum : null,
  }));
  S.masks = cleanRects(o.masks, docs, idMap, 'm').map(m => m.rect);
  S.active = docs[0]?.id || null;
  Hist.stack = []; Hist.i = -1; commit();
  S.questions.forEach(ensureImg);
}
function resetState() {
  pcCache.clear(); anCache.clear(); imgCache.clear();
  Object.assign(S, { docs: [], active: null, questions: [], masks: [], sel: null, settings: defaultSettings() });
  Hist.stack = []; Hist.i = -1;
}
