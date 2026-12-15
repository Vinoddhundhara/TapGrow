const QRCode = require('qrcode');
const fs = require('fs');
const path = require('path');

const UPLOAD_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

async function generateQR(url, label, color = '#6D4AFF', size = 300) {
  const svg = await QRCode.toString(url, {
    type: 'svg', errorCorrectionLevel: 'H', width: size, margin: 2,
    color: { dark: color, light: '#FFFFFF' }
  });

  const fs2 = Math.max(13, Math.round(size * 0.06));
  const bw = label.length * fs2 * 0.62 + 24;
  const bh = fs2 + 14;
  const cx = size / 2, cy = size / 2;

  const overlay = `
  <g>
    <rect x="${cx - bw/2 + 1}" y="${cy - bh/2 + 1}" width="${bw}" height="${bh}" rx="5" fill="rgba(0,0,0,0.15)"/>
    <rect x="${cx - bw/2}" y="${cy - bh/2}" width="${bw}" height="${bh}" rx="5" fill="white" stroke="${color}" stroke-width="2.5"/>
    <text x="${cx}" y="${cy + fs2*0.36}" text-anchor="middle"
      font-family="'Arial Black',Arial,sans-serif" font-size="${fs2}" font-weight="900"
      fill="${color}">${label.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</text>
  </g>`;

  const final = svg.replace('</svg>', `${overlay}</svg>`);
  const filename = `qr_${Date.now()}_${Math.random().toString(36).slice(2,6)}.svg`;
  fs.writeFileSync(path.join(UPLOAD_DIR, filename), final, 'utf8');
  return `/uploads/${filename}`;
}

module.exports = { generateQR };
