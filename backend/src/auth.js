const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const SECRET = process.env.JWT_SECRET || 'qrflow_dev_secret_change_in_production';

// Admin credentials from env (with secure defaults for dev)
const ADMIN = {
  _id: 'admin_001',
  email: (process.env.ADMIN_EMAIL || 'admin@qrflow.com').toLowerCase(),
  passwordHash: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'Admin@123456', 10),
  name: 'QRFlow Admin'
};

const signToken = (id) => jwt.sign({ id }, SECRET, { expiresIn: '7d' });

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1] || req.cookies?.token;
  if (!token) return res.status(401).json({ success: false, message: 'Not authenticated' });
  try {
    const dec = jwt.verify(token, SECRET);
    if (dec.id !== ADMIN._id) throw new Error();
    req.admin = { _id: ADMIN._id, name: ADMIN.name, email: ADMIN.email };
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

module.exports = { ADMIN, signToken, authMiddleware };
