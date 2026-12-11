// QR Code for a test link: shown in a window, saved as a PNG (title + QR + link) or printed on A4.
// The code is made in the browser (qrcode-generator, pinned in cdn.js); the link is never sent anywhere.
import { esc, ICONS, openModal, toast, errorMessage } from './ui.js';
import { loadLib } from './cdn.js';

const QUIET = 4; // blank border around the code, in modules (the QR standard asks for 4)

async function makeQr(text) {
  const qrcode = await loadLib('qrcode');
  const qr = qrcode(0, 'M'); // smallest version that fits; medium error correction survives print smudges
  qr.addData(text, 'Byte');
  qr.make();
  return qr;
}

// Crisp vector code for the window: one path, one square per dark module.
function qrSvg(qr) {
  const n = qr.getModuleCount();
  const size = n + QUIET * 2;
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + QUIET} ${r + QUIET}h1v1h-1z`;
  return `<svg class="qr-code" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
}

// Breaks text into lines that fit maxWidth. Thai has no spaces between words, so it breaks by character
// (Intl.Segmenter keeps Thai vowel and tone marks with their letter).
function wrap(ctx, text, maxWidth) {
  const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map((s) => s.segment) : [...text];
  const lines = [];
  let line = '';
  for (const part of seg) {
    if (line && ctx.measureText(line + part).width > maxWidth) { lines.push(line.trim()); line = part.trimStart(); }
    else line += part;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// PNG card, 1200px wide: title, "scan" line, the code, then the link.
function qrCanvas(qr, title, link) {
  const font = getComputedStyle(document.body).fontFamily;
  const W = 1200, pad = 90, qrPx = 820;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `700 60px ${font}`;
  const titleLines = wrap(ctx, title, W - pad * 2);
  ctx.font = `500 30px ${font}`;
  const linkLines = wrap(ctx, link, W - pad * 2);
  const H = pad + titleLines.length * 76 + 60 + qrPx + 40 + linkLines.length * 42 + pad - 20;
  c.width = W; c.height = H;
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  let y = pad;
  ctx.fillStyle = '#111'; ctx.font = `700 60px ${font}`;
  titleLines.forEach((l) => { ctx.fillText(l, W / 2, y); y += 76; });
  ctx.fillStyle = '#5F5E58'; ctx.font = `500 36px ${font}`;
  ctx.fillText('สแกนเพื่อทำแบบทดสอบ', W / 2, y + 4); y += 60;
  const n = qr.getModuleCount(), cell = Math.floor(qrPx / (n + QUIET * 2)), x0 = (W - cell * n) / 2, y0 = y + (qrPx - cell * n) / 2;
  ctx.fillStyle = '#111';
  for (let r = 0; r < n; r++) for (let col = 0; col < n; col++) if (qr.isDark(r, col)) ctx.fillRect(x0 + col * cell, y0 + r * cell, cell, cell);
  y += qrPx + 40;
  ctx.fillStyle = '#5F5E58'; ctx.font = `500 30px ${font}`;
  linkLines.forEach((l) => { ctx.fillText(l, W / 2, y); y += 42; });
  return c;
}

const fileName = (id) => `${String(id).replace(/[^a-z0-9-]+/gi, '-').replace(/^-+|-+$/g, '') || 'test'}-qr.png`;

// Prints only the card, centred on an A4 page, from a hidden frame (the page behind stays as it is).
function printPng(dataUrl, title) {
  const f = document.createElement('iframe');
  f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(f);
  const doc = f.contentDocument;
  doc.open();
  doc.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>@page{size:A4;margin:15mm}html,body{margin:0;height:100%}body{display:flex;align-items:center;justify-content:center}img{width:150mm;max-height:250mm;object-fit:contain}</style></head><body><img alt="" src="${dataUrl}"></body></html>`);
  doc.close();
  const img = doc.querySelector('img');
  const go = () => {
    f.contentWindow.focus();
    f.contentWindow.print();
    setTimeout(() => f.remove(), 60000);
  };
  if (img.complete) go(); else img.onload = go;
}

export async function openTestQr({ id, title, link }) {
  let qr;
  try { qr = await makeQr(link); } catch (ex) { toast('สร้าง QR Code ไม่สำเร็จ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่', { error: true }); console.error(errorMessage(ex)); return; }
  openModal(`
    <div class="modal-head">
      <h2 id="modal-title">QR Code แบบทดสอบ</h2>
      <button type="button" class="icon-btn" data-close aria-label="ปิด">${ICONS.close}</button>
    </div>
    <div class="qr-sheet">
      <strong class="qr-title">${esc(title)}</strong>
      <span class="muted">สแกนเพื่อทำแบบทดสอบ</span>
      ${qrSvg(qr)}
      <code class="qr-link">${esc(link)}</code>
    </div>
    <div class="qr-actions">
      <button type="button" class="btn btn-dark" data-qr-png>${ICONS.download}<span>ดาวน์โหลดรูป (PNG)</span></button>
      <button type="button" class="btn" data-qr-print>${ICONS.print}<span>พิมพ์</span></button>
    </div>`, (dlg) => {
    let url = '';
    const png = () => (url ||= qrCanvas(qr, title, link).toDataURL('image/png'));
    dlg.querySelector('[data-qr-png]').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = png(); a.download = fileName(id);
      document.body.appendChild(a); a.click(); a.remove();
      toast('ดาวน์โหลดรูป QR Code แล้ว');
    });
    dlg.querySelector('[data-qr-print]').addEventListener('click', () => printPng(png(), title));
  });
}
