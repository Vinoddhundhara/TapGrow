/**
 * End-to-end API tests for the dynamic QR workflow.
 * Runs the real Express app against a throw-away data directory.
 *   npm test   (from backend/)
 */
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'tapgrow-test-'));
process.env.DATA_DIR = DATA;
process.env.UPLOAD_DIR = path.join(DATA, 'uploads');
process.env.ADMIN_EMAIL = 'owner@test.local';
process.env.ADMIN_PASSWORD = 'initial-pass-1';
process.env.PUBLIC_URL = 'https://cards.example.com';
process.env.JWT_SECRET = 'test-secret';
// MongoDB mode (MONGODB_URI=…/tapgrow-test): use a separate, empty database for this file
if (process.env.MONGODB_URI) process.env.MONGODB_URI = process.env.MONGODB_URI.replace(/\/([^/?]+)(\?|$)/, '/$1-api$2');

const sharp = require('sharp');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');
const app = require('../src/server');

let server, base, token;
const createdImages = [];

const api = async (method, url, body, { auth = true, raw = false, headers = {} } = {}) => {
  const isForm = body instanceof FormData;
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(auth ? { Authorization: `Bearer ${token}` } : {}),
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  if (raw) return res;
  return { status: res.status, body: await res.json() };
};

const form = (obj) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(obj)) fd.append(k, typeof v === 'object' && !(v instanceof Blob) ? JSON.stringify(v) : v);
  return fd;
};

const scan = (code, ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile') =>
  api('GET', `/api/public/q/${code}`, null, { auth: false, headers: { 'User-Agent': ua + Math.random() } });

before(async () => {
  if (process.env.MONGODB_URI) {
    const { MongoClient } = require('mongodb');
    const c = new MongoClient(process.env.MONGODB_URI); await c.connect(); await c.db().dropDatabase(); await c.close();
  }
  await require('../src/db').init(); // no-op with files; loads data when MONGODB_URI is set
  await new Promise(r => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}`;
  const r = await api('POST', '/api/auth/login', { email: 'owner@test.local', password: 'initial-pass-1' }, { auth: false });
  token = r.body.token;
  assert.ok(token, 'admin login works');
});

after(async () => {
  server.closeAllConnections();
  server.close();
  await require('../src/db').close();
  fs.rmSync(DATA, { recursive: true, force: true });
});

const state = {};

test('admin endpoints require authentication', async () => {
  const r = await api('GET', '/api/cards', null, { auth: false });
  assert.equal(r.status, 401);
});

test('1–2. generate 100 QR cards with unique permanent IDs and URLs', async () => {
  const t0 = Date.now();
  const r = await api('POST', '/api/cards/bulk', { quantity: 100, prefix: 'QR' });
  assert.equal(r.status, 201);
  assert.equal(r.body.count, 100);
  assert.ok(Date.now() - t0 < 3000, 'bulk generation is fast');

  const list = await api('GET', '/api/cards?limit=500');
  const cards = list.body.cards;
  assert.equal(cards.length, 100);
  assert.equal(new Set(cards.map(c => c.code)).size, 100, 'codes unique');
  assert.equal(new Set(cards.map(c => c.permanentUrl)).size, 100, 'urls unique');
  cards.forEach(c => {
    assert.match(c.code, /^QR-\d{5}$/);
    assert.equal(c.permanentUrl, `https://cards.example.com/q/${c.code}`);
    assert.equal(c.status, 'available');
  });
  assert.equal(list.body.counts.available, 100);

  // a second batch never reuses an ID
  const r2 = await api('POST', '/api/cards/bulk', { quantity: 5, prefix: 'QR' });
  assert.equal(r2.body.from, 'QR-00101');
  const all = (await api('GET', '/api/cards?limit=500')).body.cards;
  assert.equal(new Set(all.map(c => c.code)).size, 105);
  state.codes = all.map(c => c.code);
});

test('bulk generation rejects bad input', async () => {
  assert.equal((await api('POST', '/api/cards/bulk', { quantity: 0 })).status, 400);
  assert.equal((await api('POST', '/api/cards/bulk', { quantity: 5000 })).status, 400);
  assert.equal((await api('POST', '/api/cards/bulk', { quantity: 5, prefix: 'bad prefix!' })).status, 400);
});

test('3. printable PDF (A4 + A5 + custom) and ZIP downloads', async () => {
  const pdf = await api('POST', '/api/cards/print', form({ status: 'available', page: 'A4', cardWidth: 55, cardHeight: 85 }), { raw: true });
  assert.equal(pdf.status, 200);
  assert.equal(pdf.headers.get('content-type'), 'application/pdf');
  assert.equal(pdf.headers.get('x-cards'), '105');
  assert.equal(pdf.headers.get('x-cards-per-page'), '9');
  const buf = Buffer.from(await pdf.arrayBuffer());
  assert.equal(buf.subarray(0, 5).toString(), '%PDF-');
  const pages = (buf.toString('latin1').match(/\/Type \/Page\b/g) || []).length;
  assert.equal(pages, 12, '105 cards / 9 per page = 12 pages');

  const a5 = await api('POST', '/api/cards/print', form({ codes: state.codes.slice(0, 10), page: 'A5' }), { raw: true });
  assert.equal(a5.status, 200);
  assert.equal(a5.headers.get('x-cards'), '10');

  const custom = await api('POST', '/api/cards/print', form({ codes: state.codes.slice(0, 4), page: 'custom', pageWidth: 100, pageHeight: 100, cardWidth: 45, cardHeight: 45, margin: 3, gap: 4 }), { raw: true });
  assert.equal(custom.headers.get('x-cards-per-page'), '4');

  const tooBig = await api('POST', '/api/cards/print', form({ codes: state.codes.slice(0, 1), page: 'A5', cardWidth: 300 }), { raw: true });
  assert.equal(tooBig.status, 400);

  const zip = await api('POST', '/api/cards/zip', form({ codes: state.codes.slice(0, 3) }), { raw: true });
  assert.equal(zip.status, 200);
  const z = Buffer.from(await zip.arrayBuffer());
  assert.equal(z.subarray(0, 2).toString(), 'PK');
  const names = z.toString('latin1');
  ['cards-svg/QR-00001.svg', 'qr-png/QR-00003.png', 'qr-codes.csv'].forEach(n => assert.ok(names.includes(n), n));
});

test('4. a generated QR really scans to its permanent URL', async () => {
  const res = await api('GET', '/api/cards/QR-00001/png', null, { raw: true });
  assert.equal(res.status, 200);
  const png = PNG.sync.read(Buffer.from(await res.arrayBuffer()));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.ok(decoded, 'QR decodes');
  assert.equal(decoded.data, 'https://cards.example.com/q/QR-00001');

  // the printed SVG card decodes too (rasterised the way a phone camera would see it)
  const svg = await (await api('GET', '/api/cards/QR-00002/svg', null, { raw: true })).text();
  const raster = await sharp(Buffer.from(svg), { density: 300 }).flatten({ background: '#fff' }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const d2 = jsQR(new Uint8ClampedArray(raster.data), raster.info.width, raster.info.height);
  assert.ok(d2, 'SVG card decodes');
  assert.equal(d2.data, 'https://cards.example.com/q/QR-00002');
});

test('5. scanning an unassigned QR shows the inactive page', async () => {
  const r = await scan('QR-00001');
  assert.equal(r.body.type, 'unassigned');
  assert.equal(r.body.business, undefined);
  assert.equal((await scan('NOPE-1')).status, 404);
});

test('business validation blocks bad data', async () => {
  const bad = await api('POST', '/api/businesses', form({ name: '', category: 'restaurant' }));
  assert.equal(bad.status, 400);
  const xss = await api('POST', '/api/businesses', form({ name: 'X', category: 'restaurant', website: 'javascript:alert(1)' }));
  assert.equal(xss.status, 400);
  const cat = await api('POST', '/api/businesses', form({ name: 'X', category: 'spaceship' }));
  assert.equal(cat.status, 400);
  const txt = new FormData();
  txt.append('name', 'X'); txt.append('category', 'cafe');
  txt.append('images', new Blob(['<html>'], { type: 'text/html' }), 'evil.html');
  assert.equal((await api('POST', '/api/businesses', txt)).status, 400, 'non-image upload refused');
});

test('6–9. register a business on an available QR, publish, scan', async () => {
  const img = await sharp({ create: { width: 2400, height: 1600, channels: 3, background: '#c0392b' } }).jpeg().toBuffer();
  const fd = form({
    name: 'Spice Garden', category: 'restaurant', tagline: 'Authentic flavours', phone: '+91 98765 43210',
    whatsapp: '919876543210', address: 'MG Road', city: 'Pune', website: 'spicegarden.example.com',
    items: [{ name: 'Paneer Tikka', price: '₹280' }], highlights: ['Family dining'],
    social: { googleReview: 'https://g.page/r/abc/review' },
    hours: [{ day: 'Mon', open: '11:00', close: '23:00' }],
    qrCode: 'QR-00001',
  });
  fd.append('logo', new Blob([img], { type: 'image/jpeg' }), 'logo.jpg');
  fd.append('images', new Blob([img], { type: 'image/jpeg' }), 'food.jpg');
  const r = await api('POST', '/api/businesses', fd);
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const b = r.body.business;
  state.bizA = b._id;
  assert.equal(b.qrCode, 'QR-00001');
  assert.equal(b.status, 'draft');
  assert.equal(b.website, 'https://spicegarden.example.com', 'scheme added');
  assert.match(b.images[0], /^\/uploads\/biz\/.+\.webp$/);
  createdImages.push(b.logo, ...b.images);

  // image was optimised (resized to ≤1600px webp)
  const meta = await sharp(path.join(DATA, 'uploads/biz', path.basename(b.images[0]))).metadata();
  assert.equal(meta.format, 'webp');
  assert.ok(meta.width <= 1600);

  // card shows as assigned, and a draft is not public
  const cards = (await api('GET', '/api/cards?search=QR-00001')).body.cards;
  assert.equal(cards[0].status, 'assigned');
  assert.equal(cards[0].business.name, 'Spice Garden');
  const draft = await scan('QR-00001');
  assert.equal(draft.body.type, 'unpublished');
  assert.equal(draft.body.business, undefined);
  assert.ok(!JSON.stringify(draft.body).includes('Spice'), 'no private info leaked');

  // the same card can't be given to another business
  const clash = await api('POST', '/api/businesses', form({ name: 'Other', category: 'cafe', qrCode: 'QR-00001' }));
  assert.equal(clash.status, 409);

  const pub = await api('POST', `/api/businesses/${b._id}/publish`);
  assert.equal(pub.body.business.status, 'published');
  assert.equal((await api('GET', '/api/cards?search=QR-00001')).body.cards[0].status, 'published');

  const live = await scan('QR-00001');
  assert.equal(live.body.type, 'business');
  assert.equal(live.body.slug, 'spice-garden', 'readable link: /spice-garden/QR-00001');
  assert.equal(live.body.business.name, 'Spice Garden');
  assert.equal(live.body.business.items[0].name, 'Paneer Tikka');
  assert.equal(live.body.business._id, undefined, 'internal id not exposed');
});

test('publishing without a QR is refused', async () => {
  const r = await api('POST', '/api/businesses', form({ name: 'No Card Yet', category: 'gym', publish: 'true' }));
  assert.equal(r.status, 400);
});

test('10. editing details updates the same QR immediately', async () => {
  const r = await api('PUT', `/api/businesses/${state.bizA}`, form({ name: 'Spice Garden Bistro', offer: '20% off this week' }));
  assert.equal(r.status, 200);
  const live = await scan('QR-00001');
  assert.equal(live.body.business.name, 'Spice Garden Bistro');
  assert.equal(live.body.business.offer, '20% off this week');
  assert.equal(live.body.business.images.length, 1, 'images untouched by a text edit');
});

test('11. unpublishing restricts public access', async () => {
  await api('POST', `/api/businesses/${state.bizA}/unpublish`);
  const r = await scan('QR-00001');
  assert.equal(r.body.type, 'unpublished');
  assert.ok(!JSON.stringify(r.body).includes('Spice'));
  await api('POST', `/api/businesses/${state.bizA}/publish`);
});

test('12. reassigning keeps the permanent URL and both relationships correct', async () => {
  const before = (await api('GET', '/api/cards?search=QR-00001')).body.cards[0];

  // move business A from QR-00001 to QR-00002
  const mv = await api('POST', `/api/businesses/${state.bizA}/assign`, { qrCode: 'QR-00002' });
  assert.equal(mv.body.business.qrCode, 'QR-00002');
  assert.equal((await scan('QR-00002')).body.business.name, 'Spice Garden Bistro');
  assert.equal((await scan('QR-00001')).body.type, 'unassigned', 'old card released');

  // give the released QR-00001 to business B
  const b = await api('POST', '/api/businesses', form({ name: 'Glow Salon', category: 'salon', qrCode: 'QR-00001', publish: 'true' }));
  assert.equal(b.status, 201);
  state.bizB = b.body.business._id;
  assert.equal((await scan('QR-00001')).body.business.name, 'Glow Salon');

  const after = (await api('GET', '/api/cards?search=QR-00001')).body.cards[0];
  assert.equal(after.permanentUrl, before.permanentUrl, 'URL never changes');
  assert.equal(after.business.name, 'Glow Salon');

  // assignment history for A: one ended (QR-00001), one active (QR-00002)
  const detail = (await api('GET', `/api/businesses/${state.bizA}`)).body;
  assert.deepEqual(detail.history.map(h => [h.qrCode, h.status]), [['QR-00002', 'active'], ['QR-00001', 'ended']]);

  // only one active assignment per card and per business, across the whole store
  const asg = require('../src/db').readDB('qrAssignments').filter(a => a.status === 'active');
  assert.equal(new Set(asg.map(a => a.qrCode)).size, asg.length);
  assert.equal(new Set(asg.map(a => a.businessId)).size, asg.length);
});

test('disabled cards stop resolving and cannot be assigned', async () => {
  await api('PATCH', '/api/cards/QR-00050/disable', { disabled: true });
  assert.equal((await scan('QR-00050')).body.type, 'disabled');
  const r = await api('POST', `/api/businesses/${state.bizB}/assign`, { qrCode: 'QR-00050' });
  assert.equal(r.status, 400);
  const avail = (await api('GET', '/api/cards/available')).body.codes;
  assert.ok(!avail.includes('QR-00050') && !avail.includes('QR-00001') && avail.includes('QR-00003'));
});

test('13. scan analytics are recorded per QR, per business and per device, history preserved', async () => {
  await scan('QR-00002', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)');
  const a = (await api('GET', '/api/analytics?days=30')).body;
  const byQR = Object.fromEntries(a.byQR.map(x => [x.code, x.count]));
  const byBiz = Object.fromEntries(a.byBusiness.map(x => [x.name, x.count]));
  // Only live (published) views count as business scans; draft/unpublished hits are logged separately.
  // Spice Garden: 2 live views on QR-00001 while it owned the card + 2 on QR-00002 after the move.
  assert.equal(byBiz['Spice Garden Bistro'], 2 + 2);
  assert.equal(byBiz['Glow Salon'], 1);
  assert.equal(byQR['QR-00001'], 2 + 1, 'card history spans both owners');
  assert.ok(a.outcomes.unpublished >= 2 && a.outcomes.unassigned >= 1, 'non-live hits recorded by outcome');
  assert.ok(a.byDevice.find(d => d.device === 'desktop'));
  assert.ok(a.byDevice.find(d => d.device === 'mobile'));
  assert.equal(a.daily.length, 30);
  assert.equal(a.monthly.length, 12);
  assert.equal(a.daily[a.daily.length - 1].count, a.totals.scans);

  const o = (await api('GET', '/api/overview')).body.stats;
  assert.equal(o.totalCards, 105);
  assert.equal(o.assignedCards, 2);
  assert.equal(o.availableCards, 102);
  assert.equal(o.publishedBusinesses, 2);
  assert.equal(o.totalScans, a.totals.scans);
});

test('deleting a business frees its card but keeps scan history', async () => {
  await api('DELETE', `/api/businesses/${state.bizB}`);
  assert.equal((await scan('QR-00001')).body.type, 'unassigned');
  const a = (await api('GET', '/api/analytics')).body;
  assert.ok(a.byBusiness.find(x => x.name === '(deleted business)' && x.count === 1));
  await api('DELETE', `/api/businesses/${state.bizA}`);
  for (const u of createdImages) assert.ok(!fs.existsSync(path.join(DATA, 'uploads/biz', path.basename(u))), 'images cleaned up');
});

test('legacy plan endpoints are gone', async () => {
  for (const u of ['/api/plans', '/api/customers', '/api/qr', '/api/dashboard', '/api/public/page/X-1']) {
    assert.equal((await api('GET', u)).status, 404, u);
  }
});

test('password change persists, invalidates old sessions, wrong password rejected', async () => {
  const old = token;
  assert.equal((await api('PUT', '/api/auth/change-password', { currentPassword: 'nope', newPassword: 'whatever-123' })).status, 400);
  assert.equal((await api('PUT', '/api/auth/change-password', { currentPassword: 'initial-pass-1', newPassword: 'short' })).status, 400);
  const r = await api('PUT', '/api/auth/change-password', { currentPassword: 'initial-pass-1', newPassword: 'brand-new-pass-9' });
  assert.equal(r.status, 200);
  assert.equal((await api('GET', '/api/auth/me')).status, 401, 'old token rejected');
  token = r.body.token;
  assert.equal((await api('GET', '/api/auth/me')).status, 200, 'new token works');
  assert.equal((await api('POST', '/api/auth/login', { email: 'owner@test.local', password: 'initial-pass-1' }, { auth: false })).status, 401);
  assert.equal((await api('POST', '/api/auth/login', { email: 'owner@test.local', password: 'brand-new-pass-9' }, { auth: false })).status, 200);
  const stored = require('../src/db').readDB('settings').find(x => x.key === 'adminPasswordHash');
  assert.ok(stored && stored.value.startsWith('$2'), 'hash persisted, not plain text');
  assert.ok(old);
});

test('login is rate limited after repeated failures', async () => {
  let last;
  for (let i = 0; i < 11; i++) last = await api('POST', '/api/auth/login', { email: 'owner@test.local', password: 'bad' }, { auth: false });
  assert.equal(last.status, 429);
});

test('a token survives a server restart (fresh module load)', async () => {
  const jwt = require('jsonwebtoken');
  const auth = path.join(__dirname, '../src/auth.js');
  delete require.cache[require.resolve(auth)];
  const { authMiddleware } = require(auth);
  let passed = false;
  authMiddleware({ headers: { authorization: 'Bearer ' + token } }, { status: () => ({ json: () => {} }) }, () => { passed = true; });
  assert.ok(passed, 'token from before the reload still accepted');
  assert.ok(jwt.decode(token).pv);
});

test('deleting cards: by code, by status, in-use cards release their business, IDs never reused', async () => {
  const gen = await api('POST', '/api/cards/bulk', { quantity: 4, prefix: 'DEL' });
  assert.equal(gen.status, 201);
  // Publish a business on DEL-00001 and scan it once
  const biz = await api('POST', '/api/businesses', form({ name: 'Delete Test Cafe', category: 'cafe', qrCode: 'DEL-00001', publish: 'true' }));
  assert.equal(biz.status, 201);
  await scan('DEL-00001');

  // Validation
  assert.equal((await api('POST', '/api/cards/delete', {})).status, 400);
  assert.equal((await api('POST', '/api/cards/delete', { status: 'bogus' })).status, 400);
  assert.equal((await api('POST', '/api/cards/delete', { codes: ['NOPE-1'] })).status, 404);

  // Delete one available card by code
  let r = await api('POST', '/api/cards/delete', { codes: ['DEL-00004'] });
  assert.equal(r.status, 200);
  assert.equal(r.body.deleted, 1);
  assert.equal((await scan('DEL-00004')).status, 404, 'deleted card resolves to not found');

  // Delete all published cards → business released and unpublished, history kept
  const publishedBefore = (await api('GET', '/api/cards?status=published&limit=500')).body.cards.map(c => c.code);
  assert.ok(publishedBefore.includes('DEL-00001'));
  r = await api('POST', '/api/cards/delete', { status: 'published' });
  assert.equal(r.status, 200);
  assert.equal(r.body.deleted, publishedBefore.length);
  assert.ok(r.body.released.includes('Delete Test Cafe'));
  const b = (await api('GET', `/api/businesses/${biz.body.business._id}`)).body;
  assert.equal(b.business.qrCode, null);
  assert.equal(b.business.status, 'unpublished');
  assert.ok(b.history.every(h => h.status === 'ended'), 'no active assignment left');
  assert.ok(b.scans >= 1, 'scan history kept');
  assert.equal((await api('GET', '/api/cards?status=published&limit=500')).body.cards.length, 0);

  // The business can be given another card and published again
  r = await api('POST', `/api/businesses/${biz.body.business._id}/assign`, { qrCode: 'DEL-00002' });
  assert.equal(r.status, 200);

  // Delete all available cards
  const availBefore = (await api('GET', '/api/cards?status=available&limit=500')).body.counts.available;
  r = await api('POST', '/api/cards/delete', { status: 'available' });
  assert.equal(r.body.deleted, availBefore);
  assert.equal((await api('GET', '/api/cards?limit=1')).body.counts.available, 0);

  // IDs are never reused after deletion
  const again = await api('POST', '/api/cards/bulk', { quantity: 1, prefix: 'DEL' });
  assert.equal(again.body.cards?.[0]?.code ?? again.body.from, 'DEL-00005');
});

test('business names become safe readable links', () => {
  const { slugify } = require('../src/qrSystem');
  assert.equal(slugify('Saffron Table & Café'), 'saffron-table-and-cafe');
  assert.equal(slugify('  Dr. Mehta’s   Clinic!! '), 'dr-mehta-s-clinic');
  assert.equal(slugify('शिव भोजनालय'), 'business', 'names with no Latin letters still get a link');
  assert.equal(slugify('Admin'), 'admin-page', 'never clashes with app pages');
  assert.equal(slugify('Q'), 'q-page');
  assert.ok(slugify('x'.repeat(200)).length <= 60);
});

test('new cards get short, unique, easy-to-read codes that are never reused', async () => {
  const r = await api('POST', '/api/cards/bulk', { quantity: 300 });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const fresh = (await api('GET', `/api/cards?batchId=${r.body.batchId}&limit=500`)).body.cards;
  assert.equal(fresh.length, 300);
  assert.equal(new Set(fresh.map(c => c.code)).size, 300, 'unique');
  fresh.forEach(c => {
    assert.match(c.code, /^[2-9A-HJKMNP-Z]{5}$/, 'five readable characters, no 0/O/1/I/L');
    assert.equal(c.permanentUrl, `https://cards.example.com/q/${c.code}`);
  });

  // a short code scans like any other (case doesn't matter)
  const s = await scan(fresh[0].code.toLowerCase());
  assert.equal(s.body.type, 'unassigned');

  // never reuses a code that exists or that a deleted card used
  const { shortCode } = require('../src/qrSystem');
  const taken = new Set(fresh.map(c => c.code));
  for (let i = 0; i < 2000; i++) assert.ok(!taken.has(shortCode(taken)));
  await api('POST', '/api/cards/delete', { codes: [fresh[0].code] });
  const again = await api('POST', '/api/cards/bulk', { quantity: 50 });
  const next = (await api('GET', `/api/cards?batchId=${again.body.batchId}&limit=500`)).body.cards;
  assert.ok(!next.some(c => c.code === fresh[0].code), 'deleted code not handed out again');
});
