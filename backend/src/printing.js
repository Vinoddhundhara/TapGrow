/**
 * Print engine for QR cards.
 * QR codes are generated programmatically with the `qrcode` library and drawn as
 * vector squares (crisp at any print size). Nothing here is a picture of a QR.
 */
const QRCode = require('qrcode');
const PDFDocument = require('pdfkit');

const MM = 72 / 25.4; // pdf points per millimetre
const PAGE_SIZES = { A4: [210, 297], A5: [148, 210], A3: [297, 420], LETTER: [215.9, 279.4] };

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** QR module matrix: { size, isDark(r,c) } */
function qrMatrix(url) {
  // 'Q' (25%) error correction survives scuffed/laminated cards while keeping modules large.
  const qr = QRCode.create(url, { errorCorrectionLevel: 'Q' });
  const { size, data } = qr.modules;
  return { size, isDark: (r, c) => !!data[r * size + c] };
}

const clampNum = (v, def, min, max) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};

/** Normalise print options coming from the admin UI. All sizes in mm. */
function normaliseOptions(raw = {}) {
  const page = String(raw.page || 'A4').toUpperCase();
  let [pw, ph] = PAGE_SIZES[page] || [clampNum(raw.pageWidth, 210, 50, 1000), clampNum(raw.pageHeight, 297, 50, 1000)];
  if (raw.orientation === 'landscape') [pw, ph] = [Math.max(pw, ph), Math.min(pw, ph)];
  else [pw, ph] = [Math.min(pw, ph), Math.max(pw, ph)];
  const bool = (v, d) => (v === undefined ? d : v === true || v === 'true' || v === '1' || v === 'on');
  const color = /^#[0-9a-f]{6}$/i.test(raw.color || '') ? raw.color : '#111827';
  return {
    page: PAGE_SIZES[page] ? page : 'CUSTOM',
    pageW: pw, pageH: ph,
    cardW: clampNum(raw.cardWidth, 55, 25, 400),
    cardH: clampNum(raw.cardHeight, 85, 25, 400),
    margin: clampNum(raw.margin, 10, 0, 50),
    gap: clampNum(raw.gap, 6, 0, 50),
    cropMarks: bool(raw.cropMarks, true),
    cutLines: bool(raw.cutLines, false),
    showId: bool(raw.showId, true),
    headline: String(raw.headline ?? 'Scan Me').slice(0, 40),
    brandText: String(raw.brandText ?? '').slice(0, 60),
    color,
  };
}

/** How many cards fit on one page, and the grid origin (centred). */
function computeGrid(o) {
  const cols = Math.floor((o.pageW - 2 * o.margin + o.gap) / (o.cardW + o.gap));
  const rows = Math.floor((o.pageH - 2 * o.margin + o.gap) / (o.cardH + o.gap));
  const gridW = cols * o.cardW + (cols - 1) * o.gap;
  const gridH = rows * o.cardH + (rows - 1) * o.gap;
  return { cols, rows, perPage: Math.max(0, cols * rows), x0: (o.pageW - gridW) / 2, y0: (o.pageH - gridH) / 2 };
}

/**
 * Card content layout in mm, relative to the card's top-left.
 * Shared by the PDF and SVG renderers so both look the same.
 */
function cardLayout(o, hasLogo) {
  const pad = Math.min(o.cardW, o.cardH) * 0.08;
  let y = pad;
  const parts = {};
  if (hasLogo) { parts.logo = { y, h: o.cardH * 0.12 }; y += parts.logo.h + pad * 0.5; }
  if (o.headline) { parts.headline = { y, size: Math.min(o.cardW * 0.09, 6.5) }; y += parts.headline.size * 1.35 + pad * 0.4; }
  const bottom = [];
  if (o.brandText) bottom.push('brand');
  if (o.showId) bottom.push('id');
  const idSize = Math.min(o.cardW * 0.075, 5);
  const brandSize = Math.min(o.cardW * 0.05, 3.2);
  const bottomH = (o.showId ? idSize * 1.4 : 0) + (o.brandText ? brandSize * 1.5 : 0) + (bottom.length ? pad * 0.4 : 0);
  const qrMax = Math.min(o.cardW - 2 * pad, o.cardH - y - bottomH - pad);
  const qrSize = Math.max(10, qrMax);
  parts.qr = { x: (o.cardW - qrSize) / 2, y, size: qrSize };
  y += qrSize + pad * 0.4;
  if (o.showId) { parts.id = { y, size: idSize }; y += idSize * 1.4; }
  if (o.brandText) parts.brand = { y, size: brandSize };
  return parts;
}

// ── SVG (single card, used for ZIP + individual download) ───────────────────
function cardSVG(card, rawOpts = {}, logo = null) {
  const o = normaliseOptions(rawOpts);
  const L = cardLayout(o, !!logo);
  const m = qrMatrix(card.permanentUrl);
  const quiet = 2; // quiet-zone modules (white border around the code)
  const cell = L.qr.size / (m.size + quiet * 2);
  let path = '';
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      if (m.isDark(r, c)) path += `M${(L.qr.x + (c + quiet) * cell).toFixed(3)} ${(L.qr.y + (r + quiet) * cell).toFixed(3)}h${cell.toFixed(3)}v${cell.toFixed(3)}h-${cell.toFixed(3)}z`;

  const t = (y, size, text, weight = 700, fill = o.color) =>
    `<text x="${o.cardW / 2}" y="${(y + size * 0.85).toFixed(2)}" font-family="Helvetica, Arial, sans-serif" font-size="${size.toFixed(2)}" font-weight="${weight}" text-anchor="middle" fill="${fill}">${esc(text)}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${o.cardW}mm" height="${o.cardH}mm" viewBox="0 0 ${o.cardW} ${o.cardH}">
<rect width="${o.cardW}" height="${o.cardH}" rx="3" fill="#ffffff" stroke="#e5e7eb" stroke-width="0.3"/>
${logo ? `<image href="data:${logo.mime};base64,${logo.buffer.toString('base64')}" x="${o.cardW * 0.2}" y="${L.logo.y}" width="${o.cardW * 0.6}" height="${L.logo.h}" preserveAspectRatio="xMidYMid meet"/>` : ''}
${L.headline ? t(L.headline.y, L.headline.size, o.headline, 800) : ''}
<path d="${path}" fill="${o.color}"/>
${L.id ? t(L.id.y, L.id.size, card.code, 700, '#111827') : ''}
${L.brand ? t(L.brand.y, L.brand.size, o.brandText, 400, '#6b7280') : ''}
</svg>`;
}

/** Plain high-resolution PNG of the QR code only (for designers / other tools). */
function qrPNG(url, width = 1024, color = '#111827') {
  return QRCode.toBuffer(url, { errorCorrectionLevel: 'Q', width, margin: 2, color: { dark: color, light: '#FFFFFF' } });
}

// ── PDF (many cards per page) ─────────────────────────────────────────────────
function drawCard(doc, card, o, L, x, y, logo) {
  const P = (mm) => mm * MM;
  if (o.cutLines) {
    doc.save().lineWidth(0.3).dash(2, { space: 2 }).strokeColor('#9ca3af')
      .rect(P(x), P(y), P(o.cardW), P(o.cardH)).stroke().undash().restore();
  }
  if (logo && L.logo) {
    try {
      doc.image(logo.buffer, P(x + o.cardW * 0.2), P(y + L.logo.y), { fit: [P(o.cardW * 0.6), P(L.logo.h)], align: 'center', valign: 'center' });
    } catch { /* unsupported image → skip logo */ }
  }
  const text = (part, str, font, color) => {
    doc.font(font).fontSize(P(part.size)).fillColor(color)
      .text(str, P(x), P(y + part.y), { width: P(o.cardW), align: 'center', lineBreak: false });
  };
  if (L.headline) text(L.headline, o.headline, 'Helvetica-Bold', o.color);

  const m = qrMatrix(card.permanentUrl);
  const quiet = 2;
  const cell = L.qr.size / (m.size + quiet * 2);
  const qx = x + L.qr.x, qy = y + L.qr.y;
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      // tiny overlap (0.01mm) avoids hairline gaps between modules in some PDF viewers
      if (m.isDark(r, c)) doc.rect(P(qx + (c + quiet) * cell), P(qy + (r + quiet) * cell), P(cell + 0.01), P(cell + 0.01));
  doc.fillColor(o.color).fill();

  if (L.id) text(L.id, card.code, 'Helvetica-Bold', '#111827');
  if (L.brand) text(L.brand, o.brandText, 'Helvetica', '#6b7280');
}

function drawCropMarks(doc, o, x, y) {
  const P = (mm) => mm * MM;
  const len = Math.min(3, Math.max(1.5, o.gap / 2 || 3));
  const off = 0.8;
  doc.save().lineWidth(0.25).strokeColor('#000000');
  const corners = [[x, y, -1, -1], [x + o.cardW, y, 1, -1], [x, y + o.cardH, -1, 1], [x + o.cardW, y + o.cardH, 1, 1]];
  for (const [cx, cy, dx, dy] of corners) {
    doc.moveTo(P(cx + dx * off), P(cy)).lineTo(P(cx + dx * (off + len)), P(cy)).stroke();
    doc.moveTo(P(cx), P(cy + dy * off)).lineTo(P(cx), P(cy + dy * (off + len))).stroke();
  }
  doc.restore();
}

/**
 * Stream a print-ready PDF of `cards` into `out`.
 * Returns the computed grid so callers can report cards-per-page.
 */
function streamPDF(cards, rawOpts, out, { logo = null, maxPages = Infinity } = {}) {
  const o = normaliseOptions(rawOpts);
  const g = computeGrid(o);
  if (g.perPage < 1) {
    const e = new Error('Card size plus margins is larger than the page. Reduce card size or margins.');
    e.status = 400;
    throw e;
  }
  const L = cardLayout(o, !!logo);
  const doc = new PDFDocument({ size: [o.pageW * MM, o.pageH * MM], margin: 0, autoFirstPage: false, info: { Title: 'QR Cards', Creator: 'TapGrow' } });
  doc.pipe(out);
  const pages = Math.min(Math.ceil(cards.length / g.perPage), maxPages);
  for (let p = 0; p < pages; p++) {
    doc.addPage();
    const slice = cards.slice(p * g.perPage, (p + 1) * g.perPage);
    slice.forEach((card, i) => {
      const col = i % g.cols, row = Math.floor(i / g.cols);
      const x = g.x0 + col * (o.cardW + o.gap);
      const y = g.y0 + row * (o.cardH + o.gap);
      if (o.cropMarks) drawCropMarks(doc, o, x, y);
      drawCard(doc, card, o, L, x, y, logo);
    });
  }
  doc.end();
  return { ...g, pages, totalPages: Math.ceil(cards.length / g.perPage), options: o };
}

module.exports = { cardSVG, qrPNG, streamPDF, normaliseOptions, computeGrid, qrMatrix, PAGE_SIZES };
