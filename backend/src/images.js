/**
 * Image uploads for businesses: accepted in memory, decoded and re-encoded with sharp.
 * Re-encoding resizes for fast mobile loading and guarantees the stored file is a real
 * image (an uploaded .html/.svg can never be served back from /uploads).
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const sharp = require('sharp');

const BIZ_DIR = path.join(require('./config').UPLOAD_DIR, 'biz');
if (!fs.existsSync(BIZ_DIR)) fs.mkdirSync(BIZ_DIR, { recursive: true });

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 13 },
  fileFilter: (_, file, cb) => {
    if (ALLOWED.includes(file.mimetype)) return cb(null, true);
    const e = new Error('Only JPG, PNG, WebP, GIF or AVIF images are allowed');
    e.status = 400;
    cb(e);
  },
});

async function saveImage(file, kind = 'photo') {
  const isLogo = kind === 'logo';
  const name = `${Date.now()}_${crypto.randomBytes(5).toString('hex')}.webp`;
  try {
    await sharp(file.buffer, { failOn: 'error' })
      .rotate() // respect phone camera EXIF orientation
      .resize(isLogo
        ? { width: 512, height: 512, fit: 'inside', withoutEnlargement: true }
        : { width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: isLogo ? 90 : 80 })
      .toFile(path.join(BIZ_DIR, name));
  } catch {
    const e = new Error(`Could not read image "${file.originalname}"`);
    e.status = 400;
    throw e;
  }
  return `/uploads/biz/${name}`;
}

/** Delete files we own; ignores anything outside /uploads/biz/. */
function deleteImages(urls = []) {
  for (const u of urls) {
    if (typeof u !== 'string' || !u.startsWith('/uploads/biz/')) continue;
    const f = path.join(BIZ_DIR, path.basename(u));
    fs.promises.unlink(f).catch(() => {});
  }
}

module.exports = { imageUpload, saveImage, deleteImages };
