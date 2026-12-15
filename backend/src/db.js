/**
 * Storage. Two modes, same synchronous API for the rest of the app:
 *
 *  - Files (default): one JSON file per collection in DATA_DIR. Writes are atomic (temp file + rename).
 *  - MongoDB (when MONGODB_URI is set, e.g. on Render where the disk is wiped on every restart):
 *    all data is loaded into memory at startup (`init()`), reads come from memory, and every
 *    change is written through to MongoDB in order. `flush()` resolves once MongoDB has it;
 *    server.js waits for that before answering a request, so a "saved" reply really is saved.
 *
 * All operations are synchronous, so within one Node process no two requests can interleave
 * inside a read-modify-write — `transaction` relies on that.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR, MONGODB_URI } = require('./config');

const MONGO = !!MONGODB_URI;
if (!MONGO) fs.mkdirSync(DATA_DIR, { recursive: true });

// Collections that are kept newest-first (rows are added with unshift)
const NEWEST_FIRST = new Set(['activityLogs', 'qrScans', 'businesses']);

// ── MongoDB mode state ───────────────────────────────────────────────────────
let client = null;
let mdb = null;
const cache = new Map();      // name → array (the live data)
const snap = new Map();       // name → Map(id → JSON) as last sent to MongoDB, to send only changes
let queue = Promise.resolve();
let pending = 0;

const docId = (name, row) => (name === 'settings' ? row.key : row._id);
const toDoc = (name, row) => (name === 'settings' ? { _id: row.key, value: row.value } : row);
const fromDoc = (name, doc) => (name === 'settings' ? { key: doc._id, value: doc.value } : doc);

/** Load everything from MongoDB into memory. No-op in file mode. Call once before serving. */
async function init() {
  if (!MONGO || mdb) return;
  const { MongoClient } = require('mongodb');
  client = new MongoClient(MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  await client.connect();
  mdb = client.db(); // database name comes from the connection string (…mongodb.net/tapgrow?…)
  const names = (await mdb.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name).filter(n => n !== 'images');
  for (const name of names) {
    let rows = (await mdb.collection(name).find({}).toArray()).map(d => fromDoc(name, d));
    if (rows.length && rows[0].createdAt) {
      rows.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)));
      if (NEWEST_FIRST.has(name)) rows.reverse();
    }
    cache.set(name, rows);
    snap.set(name, new Map(rows.map(r => [docId(name, r), JSON.stringify(r)])));
  }
  console.log(`MongoDB: loaded ${names.length} collections`);
}

/** Run MongoDB writes one after another, retrying until they succeed (ops are idempotent). */
function enqueue(job) {
  pending++;
  queue = queue.then(async () => {
    for (let attempt = 1; ; attempt++) {
      try { await job(); break; } catch (e) {
        console.error(`MongoDB write failed (attempt ${attempt}): ${e.message}`);
        await new Promise(r => setTimeout(r, Math.min(30000, 500 * 2 ** attempt)));
      }
    }
  }).finally(() => { pending--; });
  return queue;
}

/** Resolves when every change so far is stored in MongoDB (immediately in file mode). */
const flush = () => (MONGO && pending ? queue : Promise.resolve());

async function close() {
  if (!client) return;
  await flush();
  await client.close();
  client = null; mdb = null;
}

// ── Public API ───────────────────────────────────────────────────────────────
const file = (name) => path.join(DATA_DIR, `${name}.json`);

function readDB(name) {
  if (MONGO) return structuredClone(cache.get(name) || []); // a copy, like reading a file
  const f = file(name);
  if (!fs.existsSync(f)) return [];
  const raw = fs.readFileSync(f, 'utf8');
  try { return JSON.parse(raw); } catch (e) {
    // Never silently treat a corrupt file as empty (the next write would wipe it).
    throw new Error(`Data file ${f} is corrupt: ${e.message}`);
  }
}

function writeDB(name, data) {
  if (MONGO) {
    const before = snap.get(name) || new Map();
    const after = new Map();
    const ops = [];
    for (const row of data) {
      const id = docId(name, row);
      const json = JSON.stringify(row);
      after.set(id, json);
      if (before.get(id) !== json) ops.push({ replaceOne: { filter: { _id: id }, replacement: toDoc(name, row), upsert: true } });
    }
    for (const id of before.keys()) if (!after.has(id)) ops.push({ deleteOne: { filter: { _id: id } } });
    cache.set(name, data);
    snap.set(name, after);
    if (ops.length) enqueue(() => mdb.collection(name).bulkWrite(ops, { ordered: true }));
    return;
  }
  const f = file(name);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, f);
}

const genId = () => crypto.randomBytes(9).toString('base64url');

/**
 * Multi-collection change as one unit: fn mutates the loaded arrays in place.
 * If fn throws, nothing is written.
 */
function transaction(names, fn) {
  const tables = {};
  names.forEach(n => { tables[n] = readDB(n); });
  const result = fn(tables);
  names.forEach(n => writeDB(n, tables[n]));
  return result;
}

function insert(name, doc) {
  const ts = new Date().toISOString();
  const row = { _id: genId(), ...doc, createdAt: ts, updatedAt: ts };
  if (MONGO) {
    // Fast path (used for every scan): no need to compare the whole collection
    if (!cache.has(name)) { cache.set(name, []); snap.set(name, new Map()); }
    cache.get(name).unshift(row);
    snap.get(name).set(row._id, JSON.stringify(row));
    const copy = structuredClone(row);
    enqueue(() => mdb.collection(name).replaceOne({ _id: copy._id }, copy, { upsert: true }));
    return row;
  }
  const data = readDB(name);
  data.unshift(row);
  writeDB(name, data);
  return row;
}

const findById = (name, id) => {
  if (MONGO) { const r = (cache.get(name) || []).find(x => x._id === id); return r ? structuredClone(r) : null; }
  return readDB(name).find(x => x._id === id) || null;
};

/** Settings are { key, value } rows. */
const getSetting = (key, fallback = null) => {
  const rows = MONGO ? (cache.get('settings') || []) : readDB('settings');
  const v = rows.find(s => s.key === key)?.value;
  return v === undefined || v === null ? fallback : (MONGO ? structuredClone(v) : v);
};
function setSetting(key, value) {
  transaction(['settings'], ({ settings }) => {
    const row = settings.find(s => s.key === key);
    if (row) row.value = value; else settings.push({ key, value });
  });
  return value;
}

// ── Binary files (business photos) in MongoDB mode ───────────────────────────
async function putFile(name, buffer) {
  if (!MONGO) return;
  const { Binary } = require('mongodb');
  await enqueue(() => mdb.collection('images').replaceOne(
    { _id: name }, { _id: name, data: new Binary(buffer), size: buffer.length, createdAt: new Date() }, { upsert: true }));
}
async function getFile(name) {
  if (!MONGO) return null;
  await flush();
  const doc = await mdb.collection('images').findOne({ _id: name });
  return doc ? Buffer.from(doc.data.buffer) : null;
}
function removeFiles(names) {
  if (MONGO && names.length) enqueue(() => mdb.collection('images').deleteMany({ _id: { $in: names } }));
}

module.exports = {
  readDB, writeDB, transaction, insert, findById, genId, getSetting, setSetting, DATA_DIR,
  init, flush, close, putFile, getFile, removeFiles, MONGO,
};
