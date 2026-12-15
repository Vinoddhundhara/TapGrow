/**
 * Dynamic QR system:
 *   QR cards (permanent URL /q/<CODE>)  ──assignment──▶  Business  ──▶  public landing page
 *
 * Collections (JSON files via db.js):
 *   qrCards        { _id, code, permanentUrl, disabled, batchId, createdAt }
 *   businesses     { _id, name, category, …details, logo, images[], status, qrCode, publishedAt }
 *   qrAssignments  { _id, qrCode, businessId, assignedAt, endedAt, status: 'active'|'ended' }
 *   qrScans        { _id, qrCode, businessId, outcome, scannedAt, deviceType, referrer }
 *
 * A card's status is derived (never stored) so it can't drift out of sync:
 *   disabled → 'disabled'; no active assignment → 'available';
 *   business published → 'published'; otherwise → 'assigned'.
 */
const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const { ZipArchive } = require('archiver');

const db = require('./db');
const { authMiddleware } = require('./auth');
const { validateBusiness, ValidationError, CATEGORIES, parseMaybeJSON } = require('./validate');
const { cardSVG, qrPNG, streamPDF, computeGrid, normaliseOptions } = require('./printing');
const { imageUpload, saveImage, deleteImages } = require('./images');

const router = express.Router();
const C = { cards: 'qrCards', biz: 'businesses', asg: 'qrAssignments', scans: 'qrScans' };
const MAX_IMAGES = 12;

const now = () => new Date().toISOString();
// Express 4 does not forward rejected promises to the error handler — this does.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const httpError = (status, message) => Object.assign(new Error(message), { status });
const { publicUrl: publicBaseUrl } = require('./config');

// ── helpers ──────────────────────────────────────────────────────────────────
function indexState() {
  const cards = db.readDB(C.cards);
  const businesses = db.readDB(C.biz);
  const active = db.readDB(C.asg).filter(a => a.status === 'active');
  const bizById = new Map(businesses.map(b => [b._id, b]));
  const activeByCode = new Map(active.map(a => [a.qrCode, a]));
  return { cards, businesses, bizById, activeByCode };
}

function cardStatus(card, activeByCode, bizById) {
  if (card.disabled) return 'disabled';
  const a = activeByCode.get(card.code);
  if (!a) return 'available';
  return bizById.get(a.businessId)?.status === 'published' ? 'published' : 'assigned';
}

function scanCounts(key) {
  const counts = {};
  for (const s of db.readDB(C.scans)) if (s.outcome === 'business' || key === 'qrCode') counts[s[key]] = (counts[s[key]] || 0) + 1;
  return counts;
}

const byCode = (a, b) => a.code.localeCompare(b.code, 'en', { numeric: true });

/** Fields the public may see. Internal fields (notes, timestamps, ids of other things) are left out. */
function publicBusiness(b) {
  const pick = ['name', 'category', 'themeKey', 'tagline', 'description', 'logo', 'images', 'phone', 'whatsapp',
    'email', 'website', 'address', 'city', 'mapUrl', 'items', 'highlights', 'offer', 'hours', 'social', 'qrCode'];
  const out = {};
  pick.forEach(k => { if (b[k] !== undefined) out[k] = b[k]; });
  return out;
}

/** URL-friendly version of a business name: "Saffron Table & Café" → "saffron-table-and-cafe".
 *  Keep in sync with frontend/src/lib/slug.js. */
const RESERVED_SLUGS = new Set(['admin', 'login', 'q', 'api', 'uploads', 'assets']);
function slugify(name) {
  let s = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
  if (!s) s = 'business';
  return RESERVED_SLUGS.has(s) ? `${s}-page` : s;
}

/** Short, unique, easy-to-read card code: 5 characters with no look-alikes (no 0/O, 1/I/L).
 *  31^5 ≈ 28 million codes; moves to 6 characters if 5 ever gets crowded. */
const CODE_CHARS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
function shortCode(taken) {
  for (let len = 5; ; len++) {
    for (let tries = 0; tries < 50; tries++) {
      let c = '';
      for (let i = 0; i < len; i++) c += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
      if (/^\d+$/.test(c) || taken.has(c)) continue; // all-digit codes look like phone numbers/pins
      return c;
    }
  }
}

function getBranding() {
  return { poweredByText: 'Powered by TapGrow', poweredByUrl: '', footerNote: '', ...db.getSetting('branding', {}) };
}

// ── PUBLIC: resolve a scanned QR ─────────────────────────────────────────────
const recentHits = new Map(); // de-duplicate double requests from the same device within 10s
function deviceType(ua = '') {
  if (/bot|crawler|spider|preview|facebookexternalhit|whatsapp/i.test(ua)) return 'bot';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
  return 'desktop';
}

router.get('/public/q/:code', (req, res) => {
  const code = String(req.params.code).toUpperCase();
  const { bizById, activeByCode, cards } = indexState();
  const card = cards.find(c => c.code === code);
  if (!card) return res.status(404).json({ success: false, type: 'not_found', message: 'QR code not found' });

  const a = activeByCode.get(code);
  const biz = a ? bizById.get(a.businessId) : null;
  let type;
  if (card.disabled) type = 'disabled';
  else if (!biz) type = 'unassigned';
  else if (biz.status !== 'published') type = 'unpublished';
  else type = 'business';

  // Log the scan (history is kept forever; businessId is who owned the card at that moment)
  const ua = req.get('user-agent') || '';
  const fp = crypto.createHash('sha1').update(`${code}|${req.ip}|${ua}`).digest('hex');
  const t = Date.now();
  if (!(recentHits.get(fp) > t - 10000)) {
    recentHits.set(fp, t);
    if (recentHits.size > 5000) for (const [k, v] of recentHits) if (v < t - 10000) recentHits.delete(k);
    db.insert(C.scans, {
      qrCode: code,
      businessId: biz?._id || null,
      outcome: type,
      scannedAt: now(),
      deviceType: deviceType(ua),
      referrer: String(req.get('referer') || '').slice(0, 300),
    });
  }

  if (type !== 'business') return res.json({ success: true, type, code });
  res.json({ success: true, type, code, slug: slugify(biz.name), business: publicBusiness(biz), branding: getBranding() });
});

// Everything below is admin-only
router.use(['/cards', '/businesses', '/overview', '/analytics'], authMiddleware);

// ── QR CARDS ─────────────────────────────────────────────────────────────────
router.get('/cards/config', (req, res) => {
  const base = publicBaseUrl();
  // A private/LAN address works for phones on the same Wi-Fi, but not for cards handed out to the public.
  res.json({ success: true, baseUrl: base, isLocal: /^https?:\/\/(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(base) });
});

router.post('/cards/bulk', (req, res) => {
  const quantity = parseInt(req.body.quantity, 10);
  // No prefix → short random codes like "K7M3P". With a prefix → numbered series like "QR-00001".
  const prefix = req.body.prefix ? String(req.body.prefix).toUpperCase().trim() : '';
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 2000)
    throw httpError(400, 'Quantity must be between 1 and 2000');
  if (prefix && !/^[A-Z0-9]{1,8}$/.test(prefix)) throw httpError(400, 'Prefix must be 1–8 letters/numbers');
  // Codes ever used (including deleted cards still in scan/assignment history) are never handed out again
  const usedBefore = new Set([...db.readDB(C.scans).map(x => x.qrCode), ...db.readDB(C.asg).map(x => x.qrCode)]);

  const base = publicBaseUrl();
  const batchId = db.genId();
  const created = db.transaction([C.cards, 'settings'], ({ qrCards, settings }) => {
    const existing = new Set([...usedBefore, ...qrCards.map(c => c.code)]);
    const ts = now();
    if (!prefix) {
      const out = [];
      while (out.length < quantity) {
        const code = shortCode(existing);
        existing.add(code);
        out.push({ _id: db.genId(), code, permanentUrl: `${base}/q/${code}`, disabled: false, batchId, createdAt: ts, updatedAt: ts });
      }
      qrCards.push(...out);
      return out;
    }
    let seqRow = settings.find(s => s.key === `qrSeq:${prefix}`);
    if (!seqRow) { seqRow = { key: `qrSeq:${prefix}`, value: 0 }; settings.push(seqRow); }
    const out = [];
    let n = seqRow.value;
    while (out.length < quantity) {
      n++;
      const code = `${prefix}-${String(n).padStart(5, '0')}`;
      if (existing.has(code)) continue; // never reuse an ID, even if the counter was reset
      existing.add(code);
      out.push({ _id: db.genId(), code, permanentUrl: `${base}/q/${code}`, disabled: false, batchId, createdAt: ts, updatedAt: ts });
    }
    seqRow.value = n;
    qrCards.push(...out);
    return out;
  });
  db.insert('activityLogs', { action: 'QR_BULK', desc: `${created.length} QR cards generated (${created[0].code} – ${created[created.length - 1].code})` });
  res.status(201).json({ success: true, count: created.length, from: created[0].code, to: created[created.length - 1].code, batchId });
});

router.get('/cards', (req, res) => {
  const { status, search = '', batchId } = req.query;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(500, Math.max(1, parseInt(req.query.limit, 10) || 50));
  const { cards, bizById, activeByCode } = indexState();
  const scans = scanCounts('qrCode');
  const q = String(search).toLowerCase();
  const counts = { all: cards.length, available: 0, assigned: 0, published: 0, disabled: 0 };

  const rows = cards.sort(byCode).map(c => {
    const st = cardStatus(c, activeByCode, bizById);
    counts[st]++;
    const a = activeByCode.get(c.code);
    const b = a ? bizById.get(a.businessId) : null;
    return { ...c, status: st, business: b ? { _id: b._id, name: b.name, status: b.status } : null, assignedAt: a?.assignedAt || null, scans: scans[c.code] || 0 };
  }).filter(c =>
    (!status || c.status === status) &&
    (!batchId || c.batchId === batchId) &&
    (!q || c.code.toLowerCase().includes(q) || c.business?.name.toLowerCase().includes(q)));

  res.json({ success: true, cards: rows.slice((page - 1) * limit, page * limit), total: rows.length, page, pages: Math.ceil(rows.length / limit) || 1, counts });
});

router.get('/cards/available', (req, res) => {
  const { cards, bizById, activeByCode } = indexState();
  const list = cards.filter(c => cardStatus(c, activeByCode, bizById) === 'available').sort(byCode).map(c => c.code);
  res.json({ success: true, codes: list });
});

/**
 * Delete cards permanently — by `codes` (array) or by `status`
 * (available | assigned | published | disabled | all).
 * A card in use is released first: its business stays (unpublished, no QR) and
 * can be given another card. Scan history is kept. Deleted IDs are never reused,
 * and a deleted card's printed QR shows "not found".
 */
const CARD_STATUSES = ['available', 'assigned', 'published', 'disabled', 'all'];
router.post('/cards/delete', (req, res) => {
  const codes = Array.isArray(req.body.codes) ? req.body.codes.map(c => String(c).toUpperCase()) : null;
  const status = req.body.status;
  if (!codes?.length && !CARD_STATUSES.includes(status)) throw httpError(400, 'Choose cards to delete');

  const result = db.transaction(TX, (t) => {
    const bizById = new Map(t.businesses.map(b => [b._id, b]));
    const activeByCode = new Map(t.qrAssignments.filter(a => a.status === 'active').map(a => [a.qrCode, a]));
    const wanted = codes ? new Set(codes) : null;
    const doomed = t.qrCards.filter(c => (wanted ? wanted.has(c.code) : status === 'all' || cardStatus(c, activeByCode, bizById) === status));
    if (!doomed.length) throw httpError(404, 'No matching cards to delete');

    const released = [];
    for (const card of doomed) {
      const a = activeByCode.get(card.code);
      const b = a && bizById.get(a.businessId);
      if (b) { unassignInTx(t, b); b.updatedAt = now(); released.push(b.name); }
      else if (a) { a.status = 'ended'; a.endedAt = now(); }
    }
    const gone = new Set(doomed.map(c => c.code));
    t.qrCards = t.qrCards.filter(c => !gone.has(c.code));
    return { deleted: doomed.length, codes: [...gone].sort(), released };
  });

  const range = result.codes.length > 1 ? `${result.codes[0]} – ${result.codes[result.codes.length - 1]}` : result.codes[0];
  db.insert('activityLogs', {
    action: 'QR_DELETED',
    desc: `${result.deleted} QR card${result.deleted === 1 ? '' : 's'} deleted (${range})${result.released.length ? ` · released from ${result.released.length} business${result.released.length === 1 ? '' : 'es'}` : ''}`,
  });
  res.json({ success: true, ...result });
});

router.patch('/cards/:code/disable', (req, res) => {
  const code = req.params.code.toUpperCase();
  const disabled = req.body.disabled !== false;
  const card = db.transaction([C.cards], ({ qrCards }) => {
    const c = qrCards.find(x => x.code === code);
    if (!c) throw httpError(404, 'QR card not found');
    c.disabled = disabled;
    c.updatedAt = now();
    return c;
  });
  res.json({ success: true, card });
});

const findCard = (code) => db.readDB(C.cards).find(c => c.code === String(code).toUpperCase());

router.get('/cards/:code/svg', (req, res) => {
  const card = findCard(req.params.code);
  if (!card) throw httpError(404, 'QR card not found');
  res.set('Content-Type', 'image/svg+xml');
  res.set('Content-Disposition', `attachment; filename="${card.code}.svg"`);
  res.send(cardSVG(card, req.query));
});

router.get('/cards/:code/png', ah(async (req, res) => {
  const card = findCard(req.params.code);
  if (!card) throw httpError(404, 'QR card not found');
  const color = /^#[0-9a-f]{6}$/i.test(req.query.color || '') ? req.query.color : '#111827';
  res.set('Content-Type', 'image/png');
  res.set('Content-Disposition', `attachment; filename="${card.code}.png"`);
  res.send(await qrPNG(card.permanentUrl, 1024, color));
}));

// Selection of cards for print/zip: explicit codes, a status, a batch, or a code range.
function selectCards(body) {
  const { cards, bizById, activeByCode } = indexState();
  let list = cards.sort(byCode);
  const codes = parseMaybeJSON(body.codes, null);
  if (Array.isArray(codes) && codes.length) {
    const set = new Set(codes.map(c => String(c).toUpperCase()));
    list = list.filter(c => set.has(c.code));
  } else {
    if (body.status && body.status !== 'all') list = list.filter(c => cardStatus(c, activeByCode, bizById) === body.status);
    if (body.batchId) list = list.filter(c => c.batchId === body.batchId);
    if (body.from || body.to) {
      const cmp = (a, b) => a.localeCompare(b, 'en', { numeric: true });
      const from = String(body.from || '').toUpperCase(), to = String(body.to || '').toUpperCase();
      list = list.filter(c => (!from || cmp(c.code, from) >= 0) && (!to || cmp(c.code, to) <= 0));
    }
  }
  if (!list.length) throw httpError(400, 'No QR cards match this selection');
  return list;
}

// Logo for print must be PNG/JPEG (what PDF supports natively)
const printLogo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 },
  fileFilter: (_, f, cb) => (['image/png', 'image/jpeg'].includes(f.mimetype) ? cb(null, true) : cb(httpError(400, 'Logo must be PNG or JPG'))),
}).single('logo');
const logoOf = (req) => (req.file ? { buffer: req.file.buffer, mime: req.file.mimetype } : null);

router.post('/cards/layout', (req, res) => {
  const o = normaliseOptions(req.body);
  res.json({ success: true, ...computeGrid(o), options: o });
});

router.post('/cards/print', printLogo, (req, res) => {
  const cards = selectCards(req.body);
  const preview = req.query.preview === '1';
  const o = normaliseOptions(req.body);
  const g = computeGrid(o);
  if (g.perPage < 1) throw httpError(400, 'Card size plus margins is larger than the page. Reduce card size or margins.');
  res.set('Content-Type', 'application/pdf');
  res.set('Content-Disposition', `${preview ? 'inline' : 'attachment'}; filename="qr-cards-${cards[0].code}-to-${cards[cards.length - 1].code}.pdf"`);
  res.set('X-Cards', String(cards.length));
  res.set('X-Cards-Per-Page', String(g.perPage));
  res.set('X-Total-Pages', String(Math.ceil(cards.length / g.perPage)));
  res.set('Access-Control-Expose-Headers', 'X-Cards, X-Cards-Per-Page, X-Total-Pages, Content-Disposition');
  streamPDF(cards, req.body, res, { logo: logoOf(req), maxPages: preview ? 2 : Infinity });
});

router.post('/cards/zip', printLogo, async (req, res, next) => {
  try {
    const cards = selectCards(req.body);
    const logo = logoOf(req);
    const o = normaliseOptions(req.body);
    res.set('Content-Type', 'application/zip');
    res.set('Content-Disposition', `attachment; filename="qr-cards-${cards[0].code}-to-${cards[cards.length - 1].code}.zip"`);
    const zip = new ZipArchive({ zlib: { level: 6 } });
    zip.on('error', next);
    zip.pipe(res);
    const csv = ['code,url'];
    for (const c of cards) {
      zip.append(cardSVG(c, req.body, logo), { name: `cards-svg/${c.code}.svg` });
      zip.append(await qrPNG(c.permanentUrl, 1024, o.color), { name: `qr-png/${c.code}.png` });
      csv.push(`${c.code},${c.permanentUrl}`);
    }
    zip.append(csv.join('\n'), { name: 'qr-codes.csv' });
    await zip.finalize();
  } catch (e) { next(e); }
});

// ── BUSINESSES ───────────────────────────────────────────────────────────────
const bizUpload = imageUpload.fields([{ name: 'logo', maxCount: 1 }, { name: 'images', maxCount: MAX_IMAGES }]);

/** Inside a transaction: end the business's current assignment and give it `code`. */
function assignInTx(t, business, code) {
  const card = t.qrCards.find(c => c.code === code);
  if (!card) throw httpError(400, `QR card ${code} does not exist`);
  if (card.disabled) throw httpError(400, `QR card ${code} is disabled`);
  const taken = t.qrAssignments.find(a => a.status === 'active' && a.qrCode === code);
  if (taken && taken.businessId !== business._id) throw httpError(409, `QR card ${code} is already assigned to another business`);
  if (taken) return; // already assigned to this business
  const ts = now();
  t.qrAssignments.filter(a => a.status === 'active' && a.businessId === business._id)
    .forEach(a => { a.status = 'ended'; a.endedAt = ts; });
  t.qrAssignments.push({ _id: db.genId(), qrCode: code, businessId: business._id, assignedAt: ts, endedAt: null, status: 'active' });
  business.qrCode = code;
}

function unassignInTx(t, business) {
  const ts = now();
  t.qrAssignments.filter(a => a.status === 'active' && a.businessId === business._id)
    .forEach(a => { a.status = 'ended'; a.endedAt = ts; });
  business.qrCode = null;
  if (business.status === 'published') business.status = 'unpublished'; // no QR → nothing to publish on
}

function publishInTx(business) {
  if (!business.qrCode) throw httpError(400, 'Assign a QR card before publishing');
  business.status = 'published';
  business.publishedAt = now();
}

const TX = [C.biz, C.cards, C.asg];
const findBizInTx = (t, id) => {
  const b = t.businesses.find(x => x._id === id);
  if (!b) throw httpError(404, 'Business not found');
  return b;
};

async function processUploads(req) {
  const logoFile = req.files?.logo?.[0];
  const imageFiles = req.files?.images || [];
  const saved = [];
  try {
    const logo = logoFile ? await saveImage(logoFile, 'logo') : undefined;
    if (logo) saved.push(logo);
    const images = [];
    for (const f of imageFiles) { const u = await saveImage(f); saved.push(u); images.push(u); }
    return { logo, images, saved };
  } catch (e) { deleteImages(saved); throw e; }
}

router.get('/businesses', (req, res) => {
  const { search = '', status } = req.query;
  const q = String(search).toLowerCase();
  const scans = scanCounts('businessId');
  const list = db.readDB(C.biz)
    .filter(b => (!status || b.status === status) &&
      (!q || b.name.toLowerCase().includes(q) || (b.qrCode || '').toLowerCase().includes(q) || (b.phone || '').includes(q) || (b.city || '').toLowerCase().includes(q)))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(b => ({ _id: b._id, name: b.name, category: b.category, city: b.city, phone: b.phone, logo: b.logo, status: b.status, qrCode: b.qrCode, publishedAt: b.publishedAt, updatedAt: b.updatedAt, createdAt: b.createdAt, scans: scans[b._id] || 0 }));
  res.json({ success: true, businesses: list, total: list.length });
});

router.get('/businesses/:id', (req, res) => {
  const b = db.findById(C.biz, req.params.id);
  if (!b) throw httpError(404, 'Business not found');
  const history = db.readDB(C.asg).filter(a => a.businessId === b._id).sort((x, y) => y.assignedAt.localeCompare(x.assignedAt));
  const scans = db.readDB(C.scans).filter(s => s.businessId === b._id && s.outcome === 'business').length;
  res.json({ success: true, business: b, history, scans, branding: getBranding() });
});

router.post('/businesses', bizUpload, ah(async (req, res) => {
  const data = validateBusiness({ themeKey: 'auto', ...req.body });
  const qrCode = req.body.qrCode ? String(req.body.qrCode).toUpperCase() : null;
  const publish = req.body.publish === 'true' || req.body.publish === true;
  const up = await processUploads(req);
  try {
    const business = db.transaction(TX, (t) => {
      const ts = now();
      const b = {
        _id: db.genId(), ...data, logo: up.logo || null, images: up.images.slice(0, MAX_IMAGES),
        status: 'draft', qrCode: null, publishedAt: null, createdAt: ts, updatedAt: ts,
      };
      if (qrCode) assignInTx(t, b, qrCode);
      if (publish) publishInTx(b);
      t.businesses.unshift(b);
      return b;
    });
    db.insert('activityLogs', { action: 'BUSINESS_CREATED', desc: `${business.name} registered${business.qrCode ? ` on ${business.qrCode}` : ''}${business.status === 'published' ? ' and published' : ''}` });
    res.status(201).json({ success: true, business });
  } catch (e) { deleteImages(up.saved); throw e; }
}));

router.put('/businesses/:id', bizUpload, ah(async (req, res) => {
  const data = validateBusiness(req.body, { partial: true });
  const keep = parseMaybeJSON(req.body.keepImages, null); // ordered list of existing image URLs to keep
  const removeLogo = req.body.removeLogo === 'true';
  const qrCode = req.body.qrCode !== undefined ? String(req.body.qrCode).toUpperCase() : undefined;
  const publish = req.body.publish === 'true' ? true : req.body.publish === 'false' ? false : undefined;
  const up = await processUploads(req);
  let dropped = [];
  try {
    const business = db.transaction(TX, (t) => {
      const b = findBizInTx(t, req.params.id);
      const oldImages = b.images || [];
      Object.assign(b, data);
      // imageOrder: final order mixing kept URLs and "new:<n>" tokens for this request's uploads
      const order = parseMaybeJSON(req.body.imageOrder, null);
      if (Array.isArray(order)) {
        const used = new Set();
        b.images = order.map(tok => {
          if (typeof tok !== 'string') return null;
          if (tok.startsWith('new:')) { const n = Number(tok.slice(4)); used.add(n); return up.images[n] || null; }
          return oldImages.includes(tok) ? tok : null;
        }).filter(Boolean);
        b.images.push(...up.images.filter((_, n) => !used.has(n)));
        b.images = [...new Set(b.images)];
      } else {
        if (Array.isArray(keep)) b.images = keep.filter(u => oldImages.includes(u));
        b.images = [...(b.images || []), ...up.images];
      }
      if (b.images.length > MAX_IMAGES) throw httpError(400, `Maximum ${MAX_IMAGES} images per business`);
      dropped = oldImages.filter(u => !b.images.includes(u));
      if (up.logo || removeLogo) { if (b.logo) dropped.push(b.logo); b.logo = up.logo || null; }
      if (qrCode === '') unassignInTx(t, b);
      else if (qrCode) assignInTx(t, b, qrCode);
      if (publish === true) publishInTx(b);
      if (publish === false && b.status === 'published') b.status = 'unpublished';
      b.updatedAt = now();
      return b;
    });
    deleteImages(dropped);
    res.json({ success: true, business });
  } catch (e) { deleteImages(up.saved); throw e; }
}));

const action = (fn, log) => (req, res) => {
  const business = db.transaction(TX, (t) => { const b = findBizInTx(t, req.params.id); fn(t, b, req); b.updatedAt = now(); return b; });
  if (log) db.insert('activityLogs', { action: log, desc: `${business.name}: ${log.toLowerCase().replace('_', ' ')}${business.qrCode ? ` (${business.qrCode})` : ''}` });
  res.json({ success: true, business });
};

router.post('/businesses/:id/publish', action((t, b) => publishInTx(b), 'PUBLISHED'));
router.post('/businesses/:id/unpublish', action((t, b) => { if (b.status === 'published') b.status = 'unpublished'; }, 'UNPUBLISHED'));
router.post('/businesses/:id/assign', action((t, b, req) => {
  const code = String(req.body.qrCode || '').toUpperCase();
  if (!code) throw httpError(400, 'qrCode is required');
  assignInTx(t, b, code);
}, 'QR_ASSIGNED'));
router.post('/businesses/:id/unassign', action((t, b) => unassignInTx(t, b), 'QR_RELEASED'));

router.delete('/businesses/:id', (req, res) => {
  const removed = db.transaction(TX, (t) => {
    const b = findBizInTx(t, req.params.id);
    unassignInTx(t, b);
    t.businesses = t.businesses.filter(x => x._id !== b._id);
    return b;
  });
  deleteImages([removed.logo, ...(removed.images || [])]);
  db.insert('activityLogs', { action: 'BUSINESS_DELETED', desc: `${removed.name} deleted (scan history kept)` });
  res.json({ success: true });
});

// ── OVERVIEW & ANALYTICS ─────────────────────────────────────────────────────
function dayKeys(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) out.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  return out;
}

router.get('/overview', (req, res) => {
  const { cards, businesses, bizById, activeByCode } = indexState();
  const counts = { available: 0, assigned: 0, published: 0, disabled: 0 };
  cards.forEach(c => counts[cardStatus(c, activeByCode, bizById)]++);
  const scans = db.readDB(C.scans).filter(s => s.outcome === 'business');
  const days = Object.fromEntries(dayKeys(14).map(d => [d, 0]));
  scans.forEach(s => { const d = s.scannedAt.slice(0, 10); if (d in days) days[d]++; });
  const today = new Date().toISOString().slice(0, 10);
  res.json({
    success: true,
    stats: {
      totalCards: cards.length,
      availableCards: counts.available,
      assignedCards: counts.assigned + counts.published, // every card linked to a business
      publishedBusinesses: businesses.filter(b => b.status === 'published').length,
      totalBusinesses: businesses.length,
      disabledCards: counts.disabled,
      totalScans: scans.length,
      scansToday: days[today] || 0,
    },
    dailyScans: Object.entries(days).map(([date, count]) => ({ date, count })),
    recentBusinesses: businesses.slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6)
      .map(b => ({ _id: b._id, name: b.name, category: b.category, status: b.status, qrCode: b.qrCode, logo: b.logo, updatedAt: b.updatedAt })),
    recentActivity: db.readDB('activityLogs').slice(0, 8),
  });
});

router.get('/analytics', (req, res) => {
  const range = Math.min(365, Math.max(7, parseInt(req.query.days, 10) || 30));
  const all = db.readDB(C.scans);
  const scans = all.filter(s => s.outcome === 'business');
  const bizById = new Map(db.readDB(C.biz).map(b => [b._id, b]));

  const days = Object.fromEntries(dayKeys(range).map(d => [d, 0]));
  const months = {};
  for (let i = 11; i >= 0; i--) { const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months[d.toISOString().slice(0, 7)] = 0; }
  const byQR = {}, byBiz = {}, byDevice = {};
  scans.forEach(s => {
    const d = s.scannedAt.slice(0, 10), m = s.scannedAt.slice(0, 7);
    if (d in days) days[d]++;
    if (m in months) months[m]++;
    byQR[s.qrCode] = (byQR[s.qrCode] || 0) + 1;
    byBiz[s.businessId] = (byBiz[s.businessId] || 0) + 1;
    byDevice[s.deviceType] = (byDevice[s.deviceType] || 0) + 1;
  });
  const outcomes = {};
  all.forEach(s => { outcomes[s.outcome] = (outcomes[s.outcome] || 0) + 1; });

  res.json({
    success: true,
    totals: { scans: scans.length, allRequests: all.length, last7: dayKeys(7).reduce((n, d) => n + (days[d] || 0), 0), uniqueQRs: Object.keys(byQR).length },
    daily: Object.entries(days).map(([date, count]) => ({ date, count })),
    monthly: Object.entries(months).map(([month, count]) => ({ month, count })),
    byQR: Object.entries(byQR).map(([code, count]) => ({ code, count })).sort((a, b) => b.count - a.count).slice(0, 50),
    byBusiness: Object.entries(byBiz).map(([id, count]) => ({ id, name: bizById.get(id)?.name || '(deleted business)', qrCode: bizById.get(id)?.qrCode || null, count })).sort((a, b) => b.count - a.count).slice(0, 50),
    byDevice: Object.entries(byDevice).map(([device, count]) => ({ device, count })),
    outcomes,
  });
});

router.get('/meta/categories', (req, res) => res.json({ success: true, categories: CATEGORIES }));

// ── errors ───────────────────────────────────────────────────────────────────
// eslint-disable-next-line no-unused-vars
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ success: false, message: err.code === 'LIMIT_FILE_SIZE' ? 'File too large' : err.message });
  if (err instanceof ValidationError) return res.status(400).json({ success: false, message: err.message, errors: err.errors });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ success: false, message: status >= 500 ? 'Something went wrong' : err.message });
});

module.exports = router;
module.exports.slugify = slugify;
module.exports.shortCode = shortCode;
