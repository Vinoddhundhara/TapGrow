try { require('dotenv').config(); } catch {}
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const multer = require('multer');

const { ADMIN, signToken, authMiddleware } = require('./auth');
const db = require('./db');
const { generateQR } = require('./qrGen');

const app = express();
const PORT = process.env.PORT || 5000;
const FRONT = process.env.FRONTEND_URL || 'http://localhost:5173';
const IS_PROD = process.env.NODE_ENV === 'production';

// Uploads
const UPLOAD_DIR = path.join(__dirname, '../uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({
    destination: (_, __, cb) => cb(null, UPLOAD_DIR),
    filename: (_, file, cb) => cb(null, `${Date.now()}_${file.originalname.replace(/[^a-zA-Z0-9.]/g,'_')}`)
  }),
  limits: { fileSize: 5 * 1024 * 1024 }
});

// CORS — allow all in dev, restrict in prod
app.use(cors({
  origin: IS_PROD
    ? [process.env.FRONTEND_URL, process.env.DOMAIN_URL].filter(Boolean)
    : true,
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

// ── Serve React build in production ──────────────────────────────────────────
const DIST = path.join(__dirname, '../../frontend/dist');
if (IS_PROD && fs.existsSync(DIST)) {
  app.use(express.static(DIST));
  console.log('✅ Serving frontend from dist/');
}

// ── HEALTH ────────────────────────────────────────────────────────────────────
app.get('/health', (_, res) => res.json({
  status: 'ok',
  db: db.USE_MONGO ? 'mongodb' : 'json-local',
  env: process.env.NODE_ENV || 'development'
}));

// ── PLAN DEFINITIONS ──────────────────────────────────────────────────────────
const PLANS = {
  basic: {
    id: 'basic',
    name: 'Basic Plan',
    badge: '🥉',
    color: '#6b7280',
    monthlyPrice: 99,
    setupFee: 299,
    yearlyPrice: 799,
    extraCardPrice: 149,
    includedCards: 1,
    qrType: 'static',         // static only
    features: [
      'Direct Google Review QR',
      '1 Static QR Card',
      'Basic scan count',
      'No landing page',
    ],
    qrMode: 'direct',
    hasLandingPage: false,
    customerFillsData: false,
    hasMenu: false,
    hasGallery: false,
    maxLinks: 1,
  },
  medium: {
    id: 'medium',
    name: 'Medium Plan',
    badge: '🥈',
    color: '#7c3aed',
    monthlyPrice: 199,
    setupFee: 499,
    yearlyPrice: 1599,
    extraCardPrice: 199,
    includedCards: 1,
    qrType: 'dynamic',        // dynamic only
    features: [
      'Dynamic QR (URL change anytime)',
      'Branded Landing Page',
      'Google Review + WhatsApp + Call',
      'AI Review Assistant',
      'Scan Analytics',
      'Admin pre-fills data',
    ],
    qrMode: 'dynamic',
    hasLandingPage: true,
    customerFillsData: false, // admin fills
    hasMenu: false,
    hasGallery: false,
    maxLinks: 3,
  },
  pro: {
    id: 'pro',
    name: 'Pro Plan',
    badge: '🥇',
    color: '#d97706',
    monthlyPrice: 399,
    setupFee: 799,
    yearlyPrice: 2999,
    extraCardPrice: 249,
    includedCards: 1,
    qrType: 'dynamic',        // dynamic only
    features: [
      'Everything in Medium',
      'Customer self-registers',
      'All social links',
      'Digital Menu',
      'Photo Gallery (5 images)',
      'Business Hours',
      'Offers & Announcements',
      'UPI Payment button',
      'Full Analytics',
    ],
    qrMode: 'dynamic',
    hasLandingPage: true,
    customerFillsData: true,  // customer fills
    hasMenu: true,
    hasGallery: true,
    maxLinks: 8,
  },
};

app.get('/api/plans', (req, res) => {
  res.json({ success: true, plans: PLANS });
});

// ── CUSTOMERS ─────────────────────────────────────────────────────────────────
// Stats must be BEFORE /:id to avoid route conflict
app.get('/api/customers/stats/overview', authMiddleware, (req, res) => {
  const customers = db.readDB('customers');
  res.json({
    success: true,
    stats: {
      total: customers.length,
      basic:  customers.filter(c => c.plan === 'basic').length,
      medium: customers.filter(c => c.plan === 'medium').length,
      pro:    customers.filter(c => c.plan === 'pro').length,
      active: customers.filter(c => c.status === 'active').length,
      monthlyRevenue: customers
        .filter(c => c.status === 'active' && c.billingType === 'monthly')
        .reduce((sum, c) => sum + (PLANS[c.plan]?.monthlyPrice || 0), 0),
    }
  });
});

app.get('/api/customers', authMiddleware, (req, res) => {
  const { search = '', page = 1, limit = 20, plan, status } = req.query;
  const p = parseInt(page), l = parseInt(limit);
  const result = db.paginate('customers', p, l, c => {
    if (plan && c.plan !== plan) return false;
    if (status && c.status !== status) return false;
    if (search) {
      const q = search.toLowerCase();
      return c.name?.toLowerCase().includes(q) ||
             c.businessName?.toLowerCase().includes(q) ||
             c.phone?.includes(q) ||
             c.email?.toLowerCase().includes(q);
    }
    return true;
  });
  res.json({ success: true, ...result, customers: result.items });
});

app.get('/api/customers/:id', authMiddleware, (req, res) => {
  const customer = db.findById('customers', req.params.id);
  if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
  // Get all QRs for this customer
  const qrs = db.findAll('qrcodes', q => q.customerId === customer._id);
  const enrichedQRs = qrs.map(qr => ({
    ...qr,
    scanCount: db.findAll('scanLogs', s => s.qrId === qr.qrId && s.action === 'scan').length || qr.scanCount || 0
  }));
  res.json({ success: true, customer, qrs: enrichedQRs, planInfo: PLANS[customer.plan] || null });
});

app.post('/api/customers', authMiddleware, upload.single('logo'), (req, res) => {
  const {
    name, businessName, phone, email, address, category, plan,
    billingType, setupPaid, notes
  } = req.body;

  if (!name || !phone || !plan || !PLANS[plan]) {
    return res.status(400).json({ success: false, message: 'Name, phone and valid plan required' });
  }

  const customer = db.insert('customers', {
    name,
    businessName: businessName || name,
    phone,
    email: email || '',
    address: address || '',
    category: category || '',
    plan,                                    // basic | medium | pro
    billingType: billingType || 'monthly',   // monthly | yearly
    setupPaid: setupPaid === 'true' || setupPaid === true,
    setupFee: PLANS[plan].setupFee,
    monthlyPrice: PLANS[plan].monthlyPrice,
    status: 'active',
    logo: req.file ? `/uploads/${req.file.filename}` : null,
    notes: notes || '',
    joinedAt: new Date().toISOString(),
    renewalDate: billingType === 'yearly'
      ? new Date(Date.now() + 365 * 86400000).toISOString()
      : new Date(Date.now() + 30 * 86400000).toISOString(),
  });

  db.insert('activityLogs', { action: 'CUSTOMER_ADDED', desc: `Customer added: ${businessName || name} (${plan.toUpperCase()})` });
  res.status(201).json({ success: true, customer, planInfo: PLANS[plan] });
});

app.put('/api/customers/:id', authMiddleware, upload.single('logo'), (req, res) => {
  const existing = db.findById('customers', req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Not found' });
  const updates = { ...req.body };
  if (req.file) updates.logo = `/uploads/${req.file.filename}`;
  // If plan changed, update pricing
  if (updates.plan && PLANS[updates.plan]) {
    updates.setupFee = PLANS[updates.plan].setupFee;
    updates.monthlyPrice = PLANS[updates.plan].monthlyPrice;
  }
  const updated = db.updateById('customers', req.params.id, updates);
  res.json({ success: true, customer: updated });
});

app.delete('/api/customers/:id', authMiddleware, (req, res) => {
  const existing = db.findById('customers', req.params.id);
  if (!existing) return res.status(404).json({ success: false, message: 'Not found' });
  db.removeById('customers', req.params.id);
  res.json({ success: true, message: 'Customer deleted' });
});


const DEFAULT_BRANDING = {
  poweredByText: 'Powered by QRFlow',
  poweredByUrl: '',
  footerNote: '',
  showScanCount: true,
};

app.get('/api/settings/branding', authMiddleware, (req, res) => {
  const data = db.readDB('settings');
  const branding = data.find(s => s.key === 'branding');
  res.json({ success: true, branding: branding ? branding.value : DEFAULT_BRANDING });
});

app.put('/api/settings/branding', authMiddleware, (req, res) => {
  const data = db.readDB('settings');
  const idx = data.findIndex(s => s.key === 'branding');
  const updated = { ...DEFAULT_BRANDING, ...req.body };
  if (idx === -1) {
    db.writeDB('settings', [...data, { key: 'branding', value: updated }]);
  } else {
    data[idx].value = updated;
    db.writeDB('settings', data);
  }
  res.json({ success: true, branding: updated });
});

// Public branding (no auth — landing page needs it)
app.get('/api/public/branding', (req, res) => {
  const data = db.readDB('settings');
  const branding = data.find(s => s.key === 'branding');
  res.json({ success: true, branding: branding ? branding.value : DEFAULT_BRANDING });
});

// ── ADMIN AUTH ────────────────────────────────────────────────────────────────
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (email?.toLowerCase().trim() !== ADMIN.email)
    return res.status(401).json({ success: false, message: 'Invalid credentials' });
  const ok = await bcrypt.compare(password, ADMIN.passwordHash);
  if (!ok) return res.status(401).json({ success: false, message: 'Invalid credentials' });
  res.json({ success: true, token: signToken(ADMIN._id), admin: { name: ADMIN.name, email: ADMIN.email } });
});

app.get('/api/auth/me', authMiddleware, (req, res) =>
  res.json({ success: true, admin: req.admin }));

app.put('/api/auth/change-password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!await bcrypt.compare(currentPassword, ADMIN.passwordHash))
    return res.status(400).json({ success: false, message: 'Wrong current password' });
  ADMIN.passwordHash = await bcrypt.hash(newPassword, 10);
  res.json({ success: true, message: 'Password changed' });
});

// ── ADMIN: GENERATE QR ────────────────────────────────────────────────────────
app.post('/api/qr/generate', authMiddleware, async (req, res) => {
  try {
    const { name, prefix = 'QR', color = '#6D4AFF', customerId, destinationUrl } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Name required' });

    // Get customer + plan
    let customer = null;
    let plan = null;
    if (customerId) {
      customer = db.findById('customers', customerId);
      if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' });
      plan = PLANS[customer.plan];
    }

    // Auto ID
    const existing = db.findAll('qrcodes', q => q.prefix === prefix.toUpperCase());
    let nextNum = existing.length + 1;
    let qrId = `${prefix.toUpperCase()}-${nextNum}`;
    while (db.findOne('qrcodes', q => q.qrId === qrId)) {
      nextNum++;
      qrId = `${prefix.toUpperCase()}-${nextNum}`;
    }

    // Plan-based mode:
    // basic  → static, QR encodes destination URL directly
    // medium → dynamic, QR encodes landing page URL (admin pre-fills)
    // pro    → dynamic, QR encodes register page (customer fills)
    // no plan → dynamic by default
    const qrMode = plan ? plan.qrMode : 'dynamic';
    const qrColor = color || plan?.color || '#6D4AFF';
    let regUrl, imageUrl, initialStatus;

    if (qrMode === 'direct' || customer?.plan === 'basic') {
      // Basic: encode Google URL or destination directly
      const dest = destinationUrl || 'https://google.com';
      regUrl = dest;
      imageUrl = await generateQR(dest, qrId, qrColor, 300);
      initialStatus = 'published'; // basic QRs are immediately active
    } else if (customer?.plan === 'medium') {
      // Medium: QR → landing page (admin fills data via dashboard)
      regUrl = `${FRONT}/p/${qrId}`;
      imageUrl = await generateQR(regUrl, qrId, qrColor, 300);
      initialStatus = 'pending_admin_fill';
    } else {
      // Pro or no customer: QR → register page (customer fills)
      regUrl = `${FRONT}/register/${qrId}`;
      imageUrl = await generateQR(regUrl, qrId, qrColor, 300);
      initialStatus = 'pending';
    }

    const qr = db.insert('qrcodes', {
      qrId,
      prefix: prefix.toUpperCase(),
      name,
      color: qrColor,
      mode: qrMode,
      regUrl,
      imageUrl,
      customerId: customerId || null,
      customerPlan: customer?.plan || null,
      status: initialStatus,
      isActive: true,
      scanCount: 0,
      registration: null,
      destinationUrl: qrMode === 'direct' ? (destinationUrl || null) : null,
    });

    db.insert('activityLogs', {
      action: 'QR_CREATED',
      desc: `QR ${qrId} created${customer ? ` for ${customer.businessName} [${customer.plan?.toUpperCase()}]` : ''}`
    });

    res.status(201).json({ success: true, qr, planInfo: plan });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── ADMIN: QR LIST ────────────────────────────────────────────────────────────
app.get('/api/qr', authMiddleware, (req, res) => {
  const { page = 1, limit = 20, search = '', status } = req.query;
  const p = parseInt(page), l = parseInt(limit);
  const result = db.paginate('qrcodes', p, l, q => {
    if (status && q.status !== status) return false;
    if (search && !q.qrId.toLowerCase().includes(search.toLowerCase()) &&
        !q.name?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });
  res.json({ success: true, ...result, qrs: result.items });
});

// ── ADMIN: QR DETAIL ──────────────────────────────────────────────────────────
app.get('/api/qr/:id', authMiddleware, (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  const scans = db.findAll('scanLogs', s => s.qrId === qr.qrId);
  res.json({ success: true, qr, scans });
});

// ── ADMIN: EDIT QR ────────────────────────────────────────────────────────────
app.put('/api/qr/:id', authMiddleware, async (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  const { name, color, isActive } = req.body;
  const updates = {};
  if (name !== undefined) updates.name = name;
  if (color !== undefined) {
    updates.color = color;
    updates.imageUrl = await generateQR(qr.regUrl, qr.qrId, color, 300);
  }
  if (isActive !== undefined) updates.isActive = isActive;
  const updated = db.updateById('qrcodes', req.params.id, updates);
  res.json({ success: true, qr: updated });
});

// ── ADMIN: EDIT REGISTRATION DATA ─────────────────────────────────────────────
app.put('/api/qr/:id/registration', authMiddleware, upload.single('logo'), (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  const data = { ...req.body };
  if (req.file) data.logo = `/uploads/${req.file.filename}`;
  const updated = db.updateById('qrcodes', req.params.id, { registration: { ...(qr.registration || {}), ...data } });
  res.json({ success: true, qr: updated });
});

// ── ADMIN: FILL MEDIUM PLAN DATA ──────────────────────────────────────────────
// Admin fills business details for medium plan customers
app.put('/api/qr/:id/medium-fill', authMiddleware, upload.single('logo'), (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });

  const reg = {
    businessName: req.body.businessName || '',
    ownerName:    req.body.ownerName || '',
    phone:        req.body.phone || '',
    email:        req.body.email || '',
    address:      req.body.address || '',
    category:     req.body.category || '',
    description:  req.body.description || '',
    logo:         req.file ? `/uploads/${req.file.filename}` : (qr.registration?.logo || null),
    googleUrl:    req.body.googleUrl || '',
    whatsapp:     req.body.whatsapp || '',
    instagramUrl: req.body.instagramUrl || '',
    facebookUrl:  req.body.facebookUrl || '',
    youtubeUrl:   req.body.youtubeUrl || '',
    websiteUrl:   req.body.websiteUrl || '',
    filledByAdmin: true,
    filledAt: new Date().toISOString(),
  };

  const updated = db.updateById('qrcodes', req.params.id, {
    registration: reg,
    status: 'registered',
    publishAt: new Date(Date.now() + 1000).toISOString(), // publish immediately (1s)
  });

  // Auto publish after 1 second
  setTimeout(() => {
    const q = db.findById('qrcodes', req.params.id);
    if (q && q.status === 'registered') {
      db.updateById('qrcodes', req.params.id, { status: 'published', publishedAt: new Date().toISOString() });
      db.insert('activityLogs', { action: 'QR_PUBLISHED', desc: `${qr.qrId} medium plan published` });
    }
  }, 1500);

  res.json({ success: true, qr: updated });
});

// ── ADMIN: PUBLISH QR ─────────────────────────────────────────────────────────
app.post('/api/qr/:id/publish', authMiddleware, (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  if (!qr.registration) return res.status(400).json({ success: false, message: 'No registration data' });
  const updated = db.updateById('qrcodes', req.params.id, { status: 'published', publishedAt: new Date().toISOString() });
  db.insert('activityLogs', { action: 'QR_PUBLISHED', desc: `QR ${qr.qrId} published manually` });
  res.json({ success: true, qr: updated });
});

// ── ADMIN: DEACTIVATE / ACTIVATE ──────────────────────────────────────────────
app.patch('/api/qr/:id/toggle', authMiddleware, (req, res) => {
  const qr = db.findById('qrcodes', req.params.id);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  const updated = db.updateById('qrcodes', req.params.id, { isActive: !qr.isActive });
  res.json({ success: true, qr: updated });
});

// ── ADMIN: DELETE QR ──────────────────────────────────────────────────────────
app.delete('/api/qr/:id', authMiddleware, (req, res) => {
  db.removeById('qrcodes', req.params.id);
  res.json({ success: true });
});

// ── ADMIN: DASHBOARD STATS ───────────────────────────────────────────────────
app.get('/api/dashboard', authMiddleware, (req, res) => {
  const qrs = db.readDB('qrcodes');
  const scans = db.readDB('scanLogs');
  const logs = db.readDB('activityLogs');

  // Count only real scans (not register/otp actions)
  const realScans = scans.filter(s => s.action === 'scan');

  // Per-QR scan count from scanLogs (most accurate source)
  const scansByQR = {};
  realScans.forEach(s => { scansByQR[s.qrId] = (scansByQR[s.qrId] || 0) + 1; });

  // Enrich QRs with accurate scan count
  const enrichedQRs = qrs.map(q => ({
    ...q,
    scanCount: scansByQR[q.qrId] || q.scanCount || 0,
  }));

  // Daily scans last 14 days
  const days = {};
  const now = Date.now();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * 86400000).toISOString().slice(0, 10);
    days[d] = 0;
  }
  realScans.forEach(s => {
    const d = s.timestamp?.slice(0, 10);
    if (d && days[d] !== undefined) days[d]++;
  });

  // Top QRs by scan
  const topQRs = [...enrichedQRs]
    .filter(q => q.status === 'published')
    .sort((a, b) => (b.scanCount || 0) - (a.scanCount || 0))
    .slice(0, 5);

  res.json({
    success: true,
    stats: {
      total: qrs.length,
      pending: qrs.filter(q => q.status === 'pending').length,
      registered: qrs.filter(q => q.status === 'registered').length,
      published: qrs.filter(q => q.status === 'published').length,
      active: qrs.filter(q => q.isActive).length,
      totalScans: realScans.length,
    },
    dailyScans: Object.entries(days).map(([date, count]) => ({ date, count })),
    recentQRs: enrichedQRs.slice(0, 8),
    topQRs,
    recentActivity: logs.slice(0, 10),
  });
});

// ── PUBLIC: SEND OTP ──────────────────────────────────────────────────────────
app.post('/api/public/otp/send', (req, res) => {
  const { phone, qrId } = req.body;
  if (!phone || !qrId) return res.status(400).json({ success: false, message: 'Phone and QR ID required' });

  const qr = db.findOne('qrcodes', q => q.qrId === qrId);
  if (!qr) return res.status(404).json({ success: false, message: 'QR not found' });
  if (!qr.isActive) return res.status(400).json({ success: false, message: 'This QR is inactive' });

  // Remove old OTPs for this phone
  const otps = db.readDB('otps').filter(o => o.phone !== phone || o.qrId !== qrId);
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min

  db.writeDB('otps', [...otps, { phone, qrId, otp, expiresAt, verified: false }]);

  // In production: send SMS. For local dev, log it.
  console.log(`\n📱 OTP for ${phone} (${qrId}): ${otp}\n`);

  res.json({ success: true, message: 'OTP sent', devOtp: process.env.NODE_ENV !== 'production' ? otp : undefined });
});

// ── PUBLIC: VERIFY OTP ────────────────────────────────────────────────────────
app.post('/api/public/otp/verify', (req, res) => {
  const { phone, qrId, otp } = req.body;
  const otps = db.readDB('otps');
  const record = otps.find(o => o.phone === phone && o.qrId === qrId && o.otp === otp);

  if (!record) return res.status(400).json({ success: false, message: 'Invalid OTP' });
  if (new Date(record.expiresAt) < new Date()) return res.status(400).json({ success: false, message: 'OTP expired' });

  // Mark verified
  db.writeDB('otps', otps.map(o => o.phone === phone && o.qrId === qrId ? { ...o, verified: true } : o));

  // Check if already registered
  const qr = db.findOne('qrcodes', q => q.qrId === qrId);
  res.json({ success: true, alreadyRegistered: !!qr?.registration, qrStatus: qr?.status });
});

// ── PUBLIC: SUBMIT REGISTRATION ───────────────────────────────────────────────
app.post('/api/public/register', upload.single('logo'), (req, res) => {
  const { qrId, phone, otp } = req.body;

  // Re-verify OTP
  const otps = db.readDB('otps');
  const record = otps.find(o => o.phone === phone && o.qrId === qrId && o.verified);
  if (!record) return res.status(401).json({ success: false, message: 'OTP not verified' });

  const qr = db.findOne('qrcodes', q => q.qrId === qrId);
  if (!qr) return res.status(404).json({ success: false, message: 'QR not found' });

  const reg = {
    businessName: req.body.businessName || '',
    ownerName:    req.body.ownerName || '',
    phone:        phone,
    email:        req.body.email || '',
    address:      req.body.address || '',
    category:     req.body.category || '',
    description:  req.body.description || '',
    logo:         req.file ? `/uploads/${req.file.filename}` : (qr.registration?.logo || null),
    googleUrl:    req.body.googleUrl || '',
    instagramUrl: req.body.instagramUrl || '',
    facebookUrl:  req.body.facebookUrl || '',
    youtubeUrl:   req.body.youtubeUrl || '',
    websiteUrl:   req.body.websiteUrl || '',
    whatsapp:     req.body.whatsapp || '',
    registeredAt: new Date().toISOString(),
  };

  // Auto-publish after 15 minutes
  const publishAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.updateById('qrcodes', qr._id, {
    registration: reg,
    status: 'registered',
    publishAt,
    publishedAt: null,
  });

  db.insert('activityLogs', { action: 'REGISTERED', desc: `${reg.businessName} registered via ${qrId}` });
  db.insert('scanLogs', { qrId, phone, action: 'register', timestamp: new Date().toISOString() });

  res.json({ success: true, publishAt, qrId });
});

// ── PUBLIC: GET REGISTRATION (for preview/edit) ───────────────────────────────
app.get('/api/public/registration/:qrId', (req, res) => {
  const qr = db.findOne('qrcodes', q => q.qrId === req.params.qrId);
  if (!qr) return res.status(404).json({ success: false, message: 'Not found' });
  res.json({ success: true, registration: qr.registration, status: qr.status, publishAt: qr.publishAt });
});

// ── PUBLIC: SCAN QR ───────────────────────────────────────────────────────────
// This is what happens when someone scans the QR after it's published
app.get('/api/public/page/:qrId', (req, res) => {
  const qr = db.findOne('qrcodes', q => q.qrId === req.params.qrId);
  if (!qr) return res.status(404).json({ success: false, message: 'QR not found' });

  // Log scan
  db.insert('scanLogs', { qrId: qr.qrId, action: 'scan', timestamp: new Date().toISOString() });
  db.updateById('qrcodes', qr._id, { scanCount: (qr.scanCount || 0) + 1, lastScan: new Date().toISOString() });

  if (!qr.isActive) return res.json({ success: true, type: 'inactive' });
  if (qr.status === 'published') return res.json({ 
    success: true, 
    type: 'landing', 
    scanCount: qr.scanCount || 0,
    qr: { qrId: qr.qrId, ...qr.registration } 
  });
  if (qr.status === 'registered') return res.json({ success: true, type: 'pending_publish', publishAt: qr.publishAt });
  return res.json({ success: true, type: 'register', qrId: qr.qrId, name: qr.name });
});

// ── PUBLIC: PUBLISH NOW (by customer) ────────────────────────────────────────
app.post('/api/qr/:qrId/publish-public', (req, res) => {
  const { phone, otp } = req.body;
  // Verify OTP still valid
  const otps = db.readDB('otps');
  const record = otps.find(o => o.phone === phone && o.qrId === req.params.qrId && o.verified);
  if (!record) return res.status(401).json({ success: false, message: 'Session expired' });

  const qr = db.findOne('qrcodes', q => q.qrId === req.params.qrId);
  if (!qr || !qr.registration) return res.status(400).json({ success: false, message: 'No data to publish' });

  db.updateById('qrcodes', qr._id, { status: 'published', publishedAt: new Date().toISOString() });
  db.insert('activityLogs', { action: 'PUBLISHED', desc: `${qr.qrId} published by customer` });
  res.json({ success: true });
});


// AUTO-PUBLISH CRON
setInterval(() => {
  const qrs = db.readDB("qrcodes");
  const now = new Date();
  qrs.forEach(qr => {
    if (qr.status === "registered" && qr.publishAt && new Date(qr.publishAt) <= now) {
      db.updateById("qrcodes", qr._id, { status: "published", publishedAt: now.toISOString() });
      db.insert("activityLogs", { action: "AUTO_PUBLISHED", desc: `${qr.qrId} auto-published` });
      console.log('Auto-published: ' + qr.qrId);
    }
  });
}, 30 * 1000);

// Catch-all for React app in production
const DIST = path.join(__dirname, '../../frontend/dist');
if (IS_PROD && fs.existsSync(DIST)) {
  app.get("*", (req, res) => res.sendFile(path.join(DIST, "index.html")));
}

// START
async function startServer() {
  if (db.USE_MONGO) {
    try { await db.connectDB(); }
    catch (err) { console.error('MongoDB failed:', err.message); }
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log('QRFlow running on port ' + PORT);
    console.log('DB: ' + (db.USE_MONGO ? 'MongoDB' : 'JSON files'));
    console.log('Mode: ' + (process.env.NODE_ENV || 'development'));
  });
}

startServer();
