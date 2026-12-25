'use strict';
/* TestCrafter — test sayfa düzeni (A4, mm) ve çizim / dışa aktarma */

const A4 = { w: 210, h: 297 };
const MG = 15;                 // dış kenar boşluğu
const HEAD1 = 28, HEAD2 = 10;  // ilk sayfa kutusu (başlık bandı + alt başlık) / başlık bandı
const FOOT_Y = 272;            // alt bilgi üst çizgisi (alt çizgi +10 mm)
const BOTTOM = 268;            // içerik alt sınırı
const NUMW = 7.5;              // soru numarası sütunu
const FS = 3.53;               // 10 pt yazı (mm)
const DOC_FONT = 'Arial, "Liberation Sans", Arimo, Helvetica, sans-serif';

const contentTop = first => MG + (first ? HEAD1 : HEAD2) + 6.5;

function colsX() {
  return S.settings.cols === 2
    ? [[MG, A4.w / 2 - 3.5], [A4.w / 2 + 3.5, A4.w - MG]]
    : [[MG, A4.w - MG]];
}

function testLayout() {
  const st = S.settings, cx = colsX(), pages = [];
  let pg, col, y;
  const newPage = () => { pg = { items: [], first: pages.length === 0 }; pages.push(pg); col = 0; y = contentTop(pg.first); };
  const nextCol = () => { if (++col >= cx.length) newPage(); else y = contentTop(pg.first); };
  const atTop = () => Math.abs(y - contentTop(pg.first)) < 0.01;
  newPage();

  S.questions.forEach((q, i) => {
    if (q.brk === 'page' && (pg.items.length || col > 0)) newPage();
    else if (q.brk === 'col' && !atTop()) nextCol();
    const e = imgOf(q);
    const wPt = e ? e.wPt : q.w, hPt = e ? e.hPt : q.h;
    const ar = hPt / wPt;
    const avail = cx[0][1] - cx[0][0] - NUMW;
    let w = Math.min(wPt * PT2MM * (q.scale || 1), avail), h = w * ar;
    const maxH = BOTTOM - contentTop(false);
    if (h > maxH) { h = maxH; w = h / ar; }
    let guard = 0;
    while (y + h > BOTTOM + 0.01 && guard++ < 3) {
      if (atTop() && !pg.first) break;
      nextCol();
    }
    const x = cx[col][0];
    pg.items.push({ type: 'q', q, num: st.startNum + i, x, ix: x + NUMW, y, w, h });
    if (st.perCol > 0) {
      const t0 = contentTop(pg.first), slot = (BOTTOM - t0) / st.perCol;
      // Her soru en az bir dilim (çözüm alanı) kaplar; daha uzunsa hemen ardından devam edilir
      const slotEnd = t0 + (Math.floor((y - t0) / slot + 1e-6) + 1) * slot;
      y = Math.max(slotEnd, y + h + st.gap);
    } else {
      y += h + st.gap;
    }
  });

  if (st.answerKey && S.questions.length) {
    const rows = Math.ceil(S.questions.length / 4);
    if (st.keyNewCol && !atTop()) nextCol();
    // Uzun anahtar sütunlara / sayfalara bölünür
    for (let r = 0; r < rows;) {
      const top = atTop() ? y : y + 2, cap = Math.floor((BOTTOM - top - 11) / 7);
      if (cap < rows - r && !atTop()) { nextCol(); continue; }
      const take = Math.min(cap, rows - r);
      pg.items.push({ type: 'key', x: cx[col][0], y: top, w: cx[col][1] - cx[col][0], h: 11 + take * 7, rows: take, from: r * 4 });
      if ((r += take) < rows) nextCol();
    }
  }
  return pages;
}

function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Vurgu rengine göre okunur yazı rengi (açık renkte siyah, koyuda beyaz)
function inkOn(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const l = (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255;
  return l > 0.55 ? '#111' : '#fff';
}

const font = (mm, bold) => `${bold ? '700 ' : ''}${mm}px ${DOC_FONT}`;

function fitText(ctx, s, maxW) {
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

/* k: mm başına piksel */
function drawTestPage(ctx, pg, idx, k, o = {}) {
  const st = S.settings, acc = st.accent;
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, A4.w, A4.h);
  ctx.strokeStyle = acc; ctx.lineWidth = 0.38;
  ctx.textBaseline = 'middle';
  const title = (st.title || '').trim();

  // Başlık bandı (her sayfada) — ilk sayfada altına ayırıcı çizgi ve alt başlık alanı eklenir
  rrect(ctx, MG, MG, A4.w - MG * 2, pg.first ? HEAD1 : HEAD2, 2.6); ctx.stroke();
  if (pg.first) {
    ctx.beginPath(); ctx.moveTo(MG, MG + HEAD2); ctx.lineTo(A4.w - MG, MG + HEAD2); ctx.stroke();
    if (title) {
      ctx.font = font(FS, 1);
      const t = fitText(ctx, title, 160);
      const pw = ctx.measureText(t).width + 9, ph = 7.8;
      rrect(ctx, A4.w / 2 - pw / 2, MG + 1.1, pw, ph, ph / 2);
      ctx.fillStyle = acc; ctx.fill();
      ctx.fillStyle = inkOn(acc); ctx.textAlign = 'center';
      ctx.fillText(t, A4.w / 2, MG + 1.1 + ph / 2 + 0.15);
    }
    if ((st.subtitle || '').trim()) {
      ctx.font = font(FS, 1); ctx.fillStyle = '#111'; ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, st.subtitle.trim(), 165), MG + 6, MG + HEAD2 + (HEAD1 - HEAD2) / 2);
    }
  } else {
    ctx.font = font(FS, 1); ctx.fillStyle = '#111'; ctx.textAlign = 'left';
    ctx.fillText(fitText(ctx, title, 165), MG + 6, MG + HEAD2 / 2 + 0.15);
  }

  ctx.strokeStyle = acc; ctx.lineWidth = 0.38;
  if (st.cols === 2) {
    ctx.beginPath(); ctx.moveTo(A4.w / 2, MG + (pg.first ? HEAD1 : HEAD2)); ctx.lineTo(A4.w / 2, FOOT_Y); ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(MG, FOOT_Y); ctx.lineTo(A4.w - MG, FOOT_Y);
  ctx.moveTo(MG, FOOT_Y + 10); ctx.lineTo(A4.w - MG, FOOT_Y + 10);
  ctx.stroke();
  if (st.pageNums) {
    ctx.beginPath(); ctx.arc(A4.w / 2, FOOT_Y + 5, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
    ctx.font = font(FS, 1); ctx.fillStyle = '#111'; ctx.textAlign = 'center';
    ctx.fillText(String(idx + 1), A4.w / 2, FOOT_Y + 5.2);
  }

  for (const it of pg.items) {
    if (it.type === 'q') {
      ctx.font = font(FS, 1); ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillText(it.num + '.', it.x, it.y + 1.4);
      const e = imgOf(it.q);
      if (e) {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(e.canvas, it.ix, it.y, it.w, it.h);
      } else {
        ctx.fillStyle = '#eee'; ctx.fillRect(it.ix, it.y, it.w, it.h);
      }
      if (o.sel === it.q.id) {
        ctx.save(); ctx.strokeStyle = '#378ef0'; ctx.lineWidth = 0.6; ctx.setLineDash([1.6, 1]);
        ctx.strokeRect(it.x - 1.5, it.y - 1.5, it.ix - it.x + it.w + 3, it.h + 3); ctx.restore();
      }
      ctx.textBaseline = 'middle';
    } else if (it.type === 'key') {
      drawKey(ctx, it);
    }
  }
  ctx.restore();
}

function drawKey(ctx, it) {
  const n = S.questions.length;
  ctx.font = font(FS, 1); ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fitText(ctx, S.settings.keyTitle.trim() || tr('CEVAP ANAHTARI'), it.w), it.x + it.w / 2, it.y + 4);
  const ty = it.y + 9, th = it.rows * 7;
  ctx.strokeStyle = '#222'; ctx.lineWidth = 0.3;
  ctx.strokeRect(it.x, ty, it.w, th);
  const cw = it.w / 4;
  ctx.font = `600 3.5px "Courier New", "Liberation Mono", monospace`;
  ctx.textAlign = 'left';
  for (let i = it.from; i < Math.min(n, it.from + it.rows * 4); i++) {
    const r = Math.floor((i - it.from) / 4), c = i % 4;
    const cx = it.x + c * cw, cy = ty + r * 7 + 3.6;
    const q = S.questions[i];
    ctx.fillStyle = '#111';
    ctx.fillText(`${S.settings.startNum + i}.`, cx + 4, cy);
    ctx.fillStyle = q.answer ? '#111' : '#bbb';
    ctx.fillText(q.answer || '–', cx + 4 + 10, cy);
  }
}

function hitTest(pg, mx, my) {
  for (const it of pg.items) {
    if (it.type === 'q' && mx >= it.x - 1 && mx <= it.ix + it.w + 1 && my >= it.y - 1 && my <= it.y + it.h + 1) return it;
  }
  return null;
}

/* ---------------- Dışa aktarma ---------------- */
async function renderPagesForExport(dpi, onProgress) {
  await Promise.all(S.questions.map(ensureImg));
  const pages = testLayout();
  const k = dpi / 25.4;
  const c = document.createElement('canvas');
  c.width = Math.round(A4.w * k); c.height = Math.round(A4.h * k);
  const ctx = c.getContext('2d');
  const out = [];
  for (let i = 0; i < pages.length; i++) {
    drawTestPage(ctx, pages[i], i, k);
    out.push(c.toDataURL('image/jpeg', 0.93));
    onProgress && onProgress((i + 1) / pages.length);
    await new Promise(r => setTimeout(r, 0));
  }
  return out;
}

async function exportPdf(name, dpi, onProgress) {
  const imgs = await renderPagesForExport(dpi, onProgress);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  imgs.forEach((src, i) => { if (i) pdf.addPage(); pdf.addImage(src, 'JPEG', 0, 0, A4.w, A4.h, undefined, 'FAST'); });
  pdf.setProperties({ title: S.settings.title, creator: 'TestCrafter' });
  pdf.save(name);
  return imgs.length;
}

async function printTest(onProgress) {
  const imgs = await renderPagesForExport(200, onProgress);
  const f = document.createElement('iframe');
  f.tabIndex = -1;
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write('<!DOCTYPE html><html><head><title>' + esc(S.settings.title) + '</title><style>@page{size:A4;margin:0}body{margin:0}img{width:210mm;height:297mm;display:block;page-break-after:always}img:last-child{page-break-after:auto}</style></head><body>' +
    imgs.map(s => '<img src="' + s + '">').join('') + '</body></html>');
  d.close();
  await Promise.all([...d.images].map(im => im.decode().catch(() => {})));
  f.contentWindow.focus();
  f.contentWindow.print();
  f.blur(); window.focus();   // odak gizli çerçevede kalırsa klavye kısayolları çalışmaz
  setTimeout(() => f.remove(), 60000);
}
