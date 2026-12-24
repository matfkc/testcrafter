'use strict';
/* TestCrafter — çekirdek: durum, PDF yükleme, kırpma, analiz, geçmiş */

const PT2MM = 25.4 / 72;
const RS = 3;                 // kırpma çözünürlüğü (pt başına piksel ≈ 216 dpi)
const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const uid = (p = 'q') => p + Math.random().toString(36).slice(2, 9);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const r1 = v => Math.round(v * 10) / 10;

if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
}

const DEFAULT_SETTINGS = {
  title: 'TRİGONOMETRİ TARAMA TESTİ',
  subtitle: 'Kolay gelsin.',
  accent: '#f5821f',
  cols: 2,
  perCol: 2,
  gap: 10,
  startNum: 1,
  choices: 5,
  answerKey: true,
  keyNewCol: true,
  pageNums: true,
};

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
  settings: { ...DEFAULT_SETTINGS },
  opts: { autoTrim: true, hideNums: true, pad: 4, tol: 14 },
};

const docById = id => S.docs.find(d => d.id === id);
const activeDoc = () => docById(S.active);
const qById = id => S.questions.find(q => q.id === id);
const qIndex = id => S.questions.findIndex(q => q.id === id);
const qNum = q => S.settings.startNum + S.questions.indexOf(q);

/* ---------------- PDF ---------------- */
async function loadPdf(bytes, name, id) {
  const pdf = await pdfjsLib.getDocument({ data: bytes.slice() }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    const v = p.getViewport({ scale: 1 });
    pages.push({ w: v.width, h: v.height });
  }
  const doc = { id: id || uid('d'), name, pdf, bytes, pages, text: {} };
  S.docs.push(doc);
  return doc;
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
    if (m && nx && /^[.)]/.test(nx.s.trim()) && Math.abs(nx.y - it.y) < 4 && nx.x - (it.x + it.w) < 4) {
      out.push({ num: +m[1], x: it.x, y: it.y, w: nx.x + nx.w - it.x, h: it.h });
    }
  }
  return out;
}

async function findNum(doc, n, r) {
  const nums = await numItems(doc, n);
  let best = null, bd = 1e9;
  for (const it of nums) {
    if (it.y < r.y - 14 || it.y > r.y + 40) continue;
    if (it.x < r.x - 70 || it.x > r.x + r.w * 0.3) continue;
    const d = Math.abs(it.y - r.y) + Math.abs(it.x - r.x) * 0.5;
    if (d < bd) { bd = d; best = it; }
  }
  return best ? best.num : null;
}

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
  const pr = renderCrop(q).then(e => { imgCache.set(sig, e); imgPending.delete(sig); onImgReady(q); return e; })
    .catch(err => { imgPending.delete(sig); console.error(err); });
  imgPending.set(sig, pr);
  return pr;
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
    const nums = await numItems(doc, q.page);
    for (const it of nums) {
      if (it.x >= q.x - 2 && it.x < q.x + q.w * 0.3 && it.y >= q.y - 4 && it.y < q.y + 40) {
        ctx.fillRect((it.x - q.x - 1.5) * RS, (it.y - q.y - 2) * RS, (it.w + 3) * RS, (it.h + 4) * RS);
      }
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
    cands = cands.filter(c => nums.filter(it => inside(it, c)).length < 5 && !words.some(w => inside(w, c) && /CEVAP\s*ANAHTAR/i.test(w.s)));
    cands = cands.map(c => {
      const hit = nums.filter(it => it.y >= c.y - 14 && it.y <= c.y + 30 && it.x >= c.x - 80 && it.x <= c.x + c.w * 0.3)
        .sort((a, b) => Math.abs(a.y - c.y) - Math.abs(b.y - c.y))[0];
      return hit ? { ...c, srcNum: hit.num } : null;
    }).filter(Boolean);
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
async function readAnswerKey() {
  let text = '';
  for (const doc of S.docs) for (let n = 0; n < doc.pages.length; n++) text += ' ' + (await getText(doc, n)).map(i => i.s).join(' ');
  const at = text.search(/CEVAP\s*ANAHTARI/i);
  const seg = at >= 0 ? text.slice(at) : text;
  const map = {};
  const re = /(\d{1,3})\s*[.)\-–]\s*([A-E])(?![A-Za-zÇĞİÖŞÜçğıöşü])/g;
  let m;
  while ((m = re.exec(seg))) map[+m[1]] = m[2];
  let hits = 0;
  S.questions.forEach((q, i) => {
    const a = map[q.srcNum != null ? q.srcNum : i + 1];
    if (a) { q.answer = a; hits++; }
  });
  return { found: Object.keys(map).length, hits };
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
}
function restoreSnap(s) {
  const o = JSON.parse(s);
  S.questions = o.q; S.masks = o.m; S.settings = o.s;
  S.questions.forEach(ensureImg);
  if (!qById(S.sel)) S.sel = null;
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
function projectJSON() {
  return JSON.stringify({
    app: 'TestCrafter', v: 1, settings: S.settings, opts: S.opts,
    docs: S.docs.map(d => ({ id: d.id, name: d.name, data: b64(d.bytes) })),
    questions: S.questions, masks: S.masks,
  });
}
async function loadProject(json) {
  const o = JSON.parse(json);
  if (o.app !== 'TestCrafter') throw new Error('Bu bir TestCrafter proje dosyası değil.');
  S.docs = []; pcCache.clear(); anCache.clear(); imgCache.clear();
  for (const d of o.docs) await loadPdf(unb64(d.data), d.name, d.id);
  S.settings = { ...DEFAULT_SETTINGS, ...o.settings };
  S.opts = { ...S.opts, ...o.opts };
  S.questions = o.questions || []; S.masks = o.masks || [];
  S.active = S.docs[0]?.id || null; S.sel = null;
  Hist.stack = []; Hist.i = -1; commit();
  S.questions.forEach(ensureImg);
}
