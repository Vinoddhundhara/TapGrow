/**
 * JSON file storage (one file per collection in DATA_DIR).
 * All operations are synchronous, so within one Node process no two requests
 * can interleave inside a read-modify-write — `transaction` relies on that.
 * Writes are atomic (temp file + rename), so a crash never leaves a half-written file.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DATA_DIR } = require('./config');

fs.mkdirSync(DATA_DIR, { recursive: true });

const file = (name) => path.join(DATA_DIR, `${name}.json`);

function readDB(name) {
  const f = file(name);
  if (!fs.existsSync(f)) return [];
  const raw = fs.readFileSync(f, 'utf8');
  try { return JSON.parse(raw); } catch (e) {
    // Never silently treat a corrupt file as empty (the next write would wipe it).
    throw new Error(`Data file ${f} is corrupt: ${e.message}`);
  }
}

function writeDB(name, data) {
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
  const data = readDB(name);
  const ts = new Date().toISOString();
  const row = { _id: genId(), ...doc, createdAt: ts, updatedAt: ts };
  data.unshift(row);
  writeDB(name, data);
  return row;
}

const findById = (name, id) => readDB(name).find(x => x._id === id) || null;

/** Settings are { key, value } rows. */
const getSetting = (key, fallback = null) => readDB('settings').find(s => s.key === key)?.value ?? fallback;
function setSetting(key, value) {
  transaction(['settings'], ({ settings }) => {
    const row = settings.find(s => s.key === key);
    if (row) row.value = value; else settings.push({ key, value });
  });
  return value;
}

module.exports = { readDB, writeDB, transaction, insert, findById, genId, getSetting, setSetting, DATA_DIR };
