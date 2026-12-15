const config = require('./config');
config.assertProductionConfig();

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const db = require('./db');
const { authMiddleware, authRouter } = require('./auth');
const qrSystem = require('./qrSystem');

const app = express();
app.set('trust proxy', 1); // behind nginx: real client IP for scans & login rate limit
app.disable('x-powered-by');

// In production the app and API share one origin, so CORS is only needed in development.
if (!config.IS_PROD) app.use(cors({ origin: true }));
app.use(express.json({ limit: '1mb' }));

// MongoDB mode: answer only after the change is safely stored, so "Saved" always means saved
if (db.MONGO) {
  app.use((req, res, next) => {
    const send = res.send.bind(res);
    res.send = (body) => { db.flush().then(() => send(body), () => send(body)); return res; };
    next();
  });
}

// Basic security headers
app.use((req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.set('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Uploaded business images (re-encoded WebP only)
fs.mkdirSync(config.UPLOAD_DIR, { recursive: true });
if (db.MONGO) {
  // The disk is temporary: fetch a photo from MongoDB the first time it's asked for after a restart
  const { restoreImage } = require('./images');
  app.get('/uploads/biz/:name', (req, res, next) => { restoreImage(req.params.name).then(() => next(), next); });
}
app.use('/uploads', express.static(config.UPLOAD_DIR, { maxAge: '30d', immutable: true }));

app.get('/health', (_, res) => res.json({ status: 'ok' }));

// ── Auth ─────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRouter);

// ── Landing-page branding ────────────────────────────────────────────────────
const DEFAULT_BRANDING = { poweredByText: 'Powered by TapGrow', poweredByUrl: '', footerNote: '' };
const clean = (v, max) => String(v ?? '').trim().slice(0, max);

app.get('/api/settings/branding', authMiddleware, (req, res) =>
  res.json({ success: true, branding: { ...DEFAULT_BRANDING, ...db.getSetting('branding', {}) } }));

app.put('/api/settings/branding', authMiddleware, (req, res) => {
  const url = clean(req.body.poweredByUrl, 300);
  if (url && !/^https?:\/\//i.test(url)) return res.status(400).json({ success: false, message: 'Link must start with http:// or https://' });
  const branding = db.setSetting('branding', {
    poweredByText: clean(req.body.poweredByText, 80),
    poweredByUrl: url,
    footerNote: clean(req.body.footerNote, 200),
  });
  res.json({ success: true, branding });
});

// ── QR cards, businesses, public scan resolution, analytics ─────────────────
app.use('/api', qrSystem);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Not found' }));

// ── Serve the built React app in production ──────────────────────────────────
const DIST = path.join(__dirname, '../../frontend/dist');
if (config.IS_PROD) {
  if (!fs.existsSync(DIST)) {
    console.error('❌ frontend/dist not found — run `npm run build` first.');
    process.exit(1);
  }
  app.use(express.static(DIST, { index: false, maxAge: '1y', immutable: true }));
  app.get('*', (req, res) => res.set('Cache-Control', 'no-cache').sendFile(path.join(DIST, 'index.html')));
}

if (require.main === module) {
  db.init().then(() => {
    const server = app.listen(config.PORT, '0.0.0.0', () => {
      console.log(`TapGrow API on port ${config.PORT} (${config.IS_PROD ? 'production' : 'development'})`);
      console.log(`QR cards will encode: ${config.publicUrl()}/q/<ID>`);
      console.log(`Data: ${db.MONGO ? 'MongoDB' : config.DATA_DIR}`);
    });
    // Finish pending saves before the host stops the app (Render sends SIGTERM on deploy/restart)
    const stop = () => server.close(() => db.close().finally(() => process.exit(0)));
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  }).catch((e) => {
    console.error(`❌ Could not connect to the database: ${e.message}`);
    process.exit(1);
  });
}

module.exports = app;
