/**
 * Central configuration. Read once at startup.
 * In production, missing critical settings stop the server with a clear message
 * instead of silently running with unsafe defaults.
 */
try { require('dotenv').config({ quiet: true }); } catch { /* optional */ }
const os = require('os');
const path = require('path');

const IS_PROD = process.env.NODE_ENV === 'production';
// 5050 in development because macOS uses port 5000 for AirPlay Receiver.
const PORT = parseInt(process.env.PORT, 10) || (IS_PROD ? 5000 : 5050);

/** First private IPv4 address of this machine (Wi-Fi/Ethernet), for phone testing on the same network. */
function lanAddress() {
  const all = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal);
  const pick = all.find(i => /^192\.168\./.test(i.address)) || all.find(i => /^10\./.test(i.address)) || all.find(i => /^172\.(1[6-9]|2\d|3[01])\./.test(i.address));
  return pick?.address || 'localhost';
}

/**
 * The base URL printed inside every QR card.
 *  - PUBLIC_URL set → use it (production: your domain, e.g. https://cards.tapgrow.in)
 *  - development without PUBLIC_URL → this computer's Wi-Fi address, so phones on the same Wi-Fi can open scans
 */
function publicUrl() {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/+$/, '');
  const port = process.env.DEV_FRONTEND_PORT || 5174;
  return `http://${lanAddress()}:${port}`;
}

const config = {
  IS_PROD,
  PORT,
  DATA_DIR: path.resolve(process.env.DATA_DIR || path.join(__dirname, '../data')),
  // Set on hosts whose disk is wiped on restart (e.g. Render): data and photos are kept in MongoDB instead
  MONGODB_URI: (process.env.MONGODB_URI || '').trim(),
  UPLOAD_DIR: path.resolve(process.env.UPLOAD_DIR || path.join(__dirname, '../uploads')),
  JWT_SECRET: process.env.JWT_SECRET || 'dev-only-secret-not-for-production',
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || 'admin@tapgrow.local').toLowerCase().trim(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || 'changeme123',
  ADMIN_NAME: process.env.ADMIN_NAME || 'Admin',
  publicUrl,
  lanAddress,
};

function assertProductionConfig() {
  if (!IS_PROD) return;
  const problems = [];
  if (!process.env.PUBLIC_URL || !/^https?:\/\//.test(process.env.PUBLIC_URL)) problems.push('PUBLIC_URL (e.g. https://yourdomain.com) — it is printed inside every QR card');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) problems.push('JWT_SECRET (at least 32 random characters, e.g. `openssl rand -hex 32`)');
  if (!process.env.ADMIN_EMAIL) problems.push('ADMIN_EMAIL');
  if (!process.env.ADMIN_PASSWORD || process.env.ADMIN_PASSWORD.length < 8) problems.push('ADMIN_PASSWORD (at least 8 characters; used until you change it in Settings)');
  // Render's disk is temporary: without a database every card and business would vanish on the next restart
  if (process.env.RENDER && !process.env.MONGODB_URI) problems.push('MONGODB_URI (Render wipes its disk on every restart, so data must live in MongoDB Atlas)');
  if (problems.length) {
    console.error('\n❌ Missing production settings in backend/.env:\n  - ' + problems.join('\n  - ') + '\n');
    process.exit(1);
  }
}

module.exports = { ...config, assertProductionConfig };
