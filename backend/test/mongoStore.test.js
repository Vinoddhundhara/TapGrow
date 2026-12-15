/**
 * MongoDB storage mode (used on Render). Runs only when MONGODB_URI points at a test database:
 *   MONGODB_URI=mongodb://127.0.0.1:27017/tapgrow-test npm test
 * Checks that everything written survives a "restart" (a fresh load from MongoDB), including photos.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const URI = process.env.MONGODB_URI;
const SRC = path.join(__dirname, '../src');
const fresh = () => {
  for (const k of Object.keys(require.cache)) if (k.startsWith(SRC)) delete require.cache[k];
  return require('../src/db');
};

test('MongoDB mode: data and photos survive a restart', { skip: !URI && 'set MONGODB_URI to run' }, async () => {
  const { MongoClient } = require('mongodb');
  const c = new MongoClient(URI); await c.connect(); await c.db().dropDatabase(); await c.close();

  let db = fresh();
  await db.init();
  db.transaction(['qrCards'], ({ qrCards }) => { qrCards.push({ _id: 'c1', code: 'AAAAA', createdAt: '2026-01-01' }, { _id: 'c2', code: 'BBBBB', createdAt: '2026-01-02' }); });
  db.insert('activityLogs', { action: 'ONE' });
  db.insert('activityLogs', { action: 'TWO' });
  db.setSetting('qrSeq:QR', 7);
  db.setSetting('branding', { poweredByText: 'Hi' });
  db.transaction(['qrCards'], ({ qrCards }) => { qrCards[0].disabled = true; qrCards.splice(1, 1); }); // edit + delete

  // A failed transaction changes nothing
  assert.throws(() => db.transaction(['qrCards'], ({ qrCards }) => { qrCards[0].code = 'ZZZZZ'; throw new Error('boom'); }));
  assert.equal(db.readDB('qrCards')[0].code, 'AAAAA');
  // Reads are copies: changing them doesn't change stored data
  db.readDB('qrCards')[0].code = 'XXXXX';
  assert.equal(db.readDB('qrCards')[0].code, 'AAAAA');

  await db.putFile('p.webp', Buffer.from('photo-bytes'));
  db.removeFiles(['gone.webp']);
  await db.close();

  // "Restart": new process state, load from MongoDB
  db = fresh();
  await db.init();
  assert.deepEqual(db.readDB('qrCards'), [{ _id: 'c1', code: 'AAAAA', createdAt: '2026-01-01', disabled: true }]);
  assert.deepEqual(db.readDB('activityLogs').map(a => a.action), ['TWO', 'ONE'], 'newest first, like before');
  assert.equal(db.getSetting('qrSeq:QR'), 7);
  assert.deepEqual(db.getSetting('branding'), { poweredByText: 'Hi' });
  assert.equal(db.getSetting('missing', 'fallback'), 'fallback');
  assert.equal(String(await db.getFile('p.webp')), 'photo-bytes');
  assert.equal(await db.getFile('nope.webp'), null);
  await db.close();
});
