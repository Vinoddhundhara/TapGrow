/**
 * Single-admin authentication.
 * - Email from ADMIN_EMAIL. Password: ADMIN_PASSWORD until changed in Settings;
 *   after that the bcrypt hash is stored in settings and survives restarts.
 * - Tokens carry a password "version", so changing the password logs out old sessions.
 */
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./db');
const { JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = require('./config');

const ADMIN_ID = 'admin';
const envHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
const currentHash = () => db.getSetting('adminPasswordHash') || envHash;
const pwVersion = (hash) => crypto.createHash('sha256').update(hash).digest('hex').slice(0, 12);
const adminInfo = { name: ADMIN_NAME, email: ADMIN_EMAIL };

// Session version: changes only when the password is changed in Settings (the env hash is re-salted on every start).
const sessionVersion = () => { const h = db.getSetting('adminPasswordHash'); return h ? pwVersion(h) : 'env'; };
const signToken = () => jwt.sign({ id: ADMIN_ID, pv: sessionVersion() }, JWT_SECRET, { expiresIn: '7d' });

function authMiddleware(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ success: false, message: 'Not authenticated' });
  try {
    const dec = jwt.verify(token, JWT_SECRET);
    if (dec.id !== ADMIN_ID || dec.pv !== sessionVersion()) throw new Error('stale');
    req.admin = adminInfo;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Session expired, please log in again' });
  }
}

// Brute-force protection: 10 failed attempts per IP per 15 minutes.
const failures = new Map();
const WINDOW = 15 * 60 * 1000;
function tooMany(ip) {
  const now = Date.now();
  const list = (failures.get(ip) || []).filter(t => t > now - WINDOW);
  failures.set(ip, list);
  return list.length >= 10;
}

const router = express.Router();

router.post('/login', async (req, res) => {
  if (tooMany(req.ip)) return res.status(429).json({ success: false, message: 'Too many attempts. Try again in 15 minutes.' });
  const email = String(req.body.email || '').toLowerCase().trim();
  const ok = email === ADMIN_EMAIL && await bcrypt.compare(String(req.body.password || ''), currentHash());
  if (!ok) {
    failures.get(req.ip).push(Date.now());
    return res.status(401).json({ success: false, message: 'Invalid email or password' });
  }
  failures.delete(req.ip);
  res.json({ success: true, token: signToken(), admin: adminInfo });
});

router.get('/me', authMiddleware, (req, res) => res.json({ success: true, admin: req.admin }));

router.put('/change-password', authMiddleware, async (req, res) => {
  const { currentPassword = '', newPassword = '' } = req.body;
  if (!await bcrypt.compare(String(currentPassword), currentHash()))
    return res.status(400).json({ success: false, message: 'Current password is wrong' });
  if (String(newPassword).length < 8)
    return res.status(400).json({ success: false, message: 'New password must be at least 8 characters' });
  db.setSetting('adminPasswordHash', await bcrypt.hash(String(newPassword), 10));
  // Old tokens are now invalid; hand back a fresh one so this session stays logged in.
  res.json({ success: true, message: 'Password changed', token: signToken() });
});

module.exports = { authMiddleware, authRouter: router };
