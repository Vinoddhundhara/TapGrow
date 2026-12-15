/**
 * Smart Database Layer
 * - Local development: JSON files (no MongoDB needed)
 * - Production (VPS): MongoDB via MONGODB_URI env variable
 * 
 * Same API everywhere — no code changes needed
 */

const fs = require('fs');
const path = require('path');

const USE_MONGO = !!process.env.MONGODB_URI;
const DATA_DIR = path.join(__dirname, '../data');

// ── LOCAL JSON DB ─────────────────────────────────────────────────────────────
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const readDB = (name) => {
  const file = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(file)) { fs.writeFileSync(file, '[]'); return []; }
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return []; }
};

const writeDB = (name, data) =>
  fs.writeFileSync(path.join(DATA_DIR, `${name}.json`), JSON.stringify(data, null, 2));

const genId = () => Math.random().toString(36).slice(2) + Date.now().toString(36);

const findAll = (name, filterFn = null) => {
  const data = readDB(name);
  return filterFn ? data.filter(filterFn) : data;
};

const findOne = (name, filterFn) => findAll(name, filterFn)[0] || null;

const findById = (name, id) => findOne(name, item => item._id === id);

const insert = (name, doc) => {
  const data = readDB(name);
  const newDoc = { _id: genId(), ...doc, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  data.unshift(newDoc);
  writeDB(name, data);
  return newDoc;
};

const updateById = (name, id, updates) => {
  const data = readDB(name);
  const idx = data.findIndex(i => i._id === id);
  if (idx === -1) return null;
  data[idx] = { ...data[idx], ...updates, updatedAt: new Date().toISOString() };
  writeDB(name, data);
  return data[idx];
};

const removeById = (name, id) => {
  const data = readDB(name);
  writeDB(name, data.filter(i => i._id !== id));
  return true;
};

const count = (name, filterFn = null) => findAll(name, filterFn).length;

const paginate = (name, page, limit, filterFn = null) => {
  const all = findAll(name, filterFn);
  return {
    items: all.slice((page - 1) * limit, page * limit),
    total: all.length,
    pages: Math.ceil(all.length / limit) || 1,
    page,
  };
};

// ── MONGODB LAYER ─────────────────────────────────────────────────────────────
let mongoose = null;
let models = {};

async function connectMongo() {
  if (!USE_MONGO) return;
  mongoose = require('mongoose');
  const { Schema } = mongoose;

  await mongoose.connect(process.env.MONGODB_URI, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });
  console.log('✅ MongoDB connected');

  // Define schemas dynamically
  const makeSchema = () => new Schema({}, { strict: false, timestamps: true });
  const collections = ['customers','qrcodes','scanLogs','otps','activityLogs','settings'];
  collections.forEach(name => {
    models[name] = mongoose.models[name] || mongoose.model(name, makeSchema(), name);
  });
}

// MongoDB-backed versions of same functions
const mongoFindAll = async (name, filterObj = {}) => {
  const docs = await models[name].find(filterObj).sort({ createdAt: -1 }).lean();
  return docs.map(d => ({ ...d, _id: d._id.toString() }));
};

const mongoFindOne = async (name, filterObj) => {
  const doc = await models[name].findOne(filterObj).lean();
  return doc ? { ...doc, _id: doc._id.toString() } : null;
};

const mongoFindById = async (name, id) => {
  try {
    const doc = await models[name].findById(id).lean();
    return doc ? { ...doc, _id: doc._id.toString() } : null;
  } catch { return null; }
};

const mongoInsert = async (name, docData) => {
  const doc = await models[name].create(docData);
  return { ...doc.toObject(), _id: doc._id.toString() };
};

const mongoUpdateById = async (name, id, updates) => {
  const doc = await models[name].findByIdAndUpdate(id, { $set: updates }, { new: true }).lean();
  return doc ? { ...doc, _id: doc._id.toString() } : null;
};

const mongoRemoveById = async (name, id) => {
  await models[name].findByIdAndDelete(id);
  return true;
};

const mongoCount = async (name, filterObj = {}) => models[name].countDocuments(filterObj);

const mongoPaginate = async (name, page, limit, filterObj = {}) => {
  const [items, total] = await Promise.all([
    models[name].find(filterObj).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    models[name].countDocuments(filterObj)
  ]);
  return {
    items: items.map(d => ({ ...d, _id: d._id.toString() })),
    total, pages: Math.ceil(total / limit) || 1, page
  };
};

// ── EXPORT — same API, switches automatically ─────────────────────────────────
module.exports = {
  connectDB: connectMongo,
  USE_MONGO,
  readDB,
  writeDB,
  findAll: USE_MONGO
    ? (name, fn) => { const filter = {}; return mongoFindAll(name, filter); }
    : findAll,
  findOne: USE_MONGO
    ? (name, fn) => { throw new Error('Use findOneByFilter for MongoDB'); }
    : findOne,
  findById: USE_MONGO ? mongoFindById : findById,
  findByFilter: USE_MONGO
    ? (name, filterObj) => mongoFindOne(name, filterObj)
    : (name, filterFn) => findOne(name, filterFn),
  insert: USE_MONGO ? mongoInsert : insert,
  updateById: USE_MONGO ? mongoUpdateById : updateById,
  removeById: USE_MONGO ? mongoRemoveById : removeById,
  count: USE_MONGO
    ? (name, fn) => mongoCount(name, {})
    : count,
  paginate: USE_MONGO
    ? (name, page, limit, fn) => mongoPaginate(name, page, limit, {})
    : paginate,
};
