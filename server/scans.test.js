import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { createAuth } from './auth.js';
import { createScans } from './scans.js';

function setup() {
  const db = openDb(':memory:');
  const auth = createAuth(db);
  const scans = createScans(db);
  auth.register('ali', 'secret1');
  auth.register('veli', 'secret2');
  const id = (name) => db.prepare('SELECT id FROM users WHERE username = ?').get(name).id;
  return { db, scans, ali: id('ali'), veli: id('veli') };
}

const urlResult = { score: 58, label: 'Suspicious', reasons: ['a', 'b'] };
const smsResult = { score: 80, label: 'Dangerous', reasons: ['x'], links: [{ url: 'http://bit.ly/x', score: 30, label: 'Suspicious', reasons: ['y'] }] };

test('URL and SMS scans go to separate tables', () => {
  const { db, scans, ali } = setup();
  scans.add('url', ali, 'http://192.168.1.5/login', urlResult);
  scans.add('sms', ali, 'Act now http://bit.ly/x', smsResult);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM url_scans').get().n, 1);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sms_scans').get().n, 1);
});

test('list returns both types, newest first, with JSON fields parsed', async () => {
  const { scans, ali } = setup();
  scans.add('url', ali, 'first', urlResult);
  await new Promise((r) => setTimeout(r, 5));
  scans.add('sms', ali, 'second', smsResult);
  const list = scans.list(ali);
  assert.deepEqual(list.map((e) => e.input), ['second', 'first']);
  assert.equal(list[0].type, 'sms');
  assert.equal(list[0].links.length, 1);
  assert.deepEqual(list[1].reasons, ['a', 'b']);
  assert.equal('links' in list[1], false);
});

test('each user only sees their own scans', () => {
  const { scans, ali, veli } = setup();
  scans.add('url', ali, 'ali scan', urlResult);
  assert.equal(scans.list(ali).length, 1);
  assert.equal(scans.list(veli).length, 0);
});

test('remove deletes only the owner\'s scan', () => {
  const { scans, ali, veli } = setup();
  const e = scans.add('url', ali, 'ali scan', urlResult);
  assert.equal(scans.remove(veli, e.id), false);
  assert.equal(scans.list(ali).length, 1);
  assert.equal(scans.remove(ali, e.id), true);
  assert.equal(scans.list(ali).length, 0);
  assert.equal(scans.remove(ali, e.id), false);
});

test('deleting a user removes their scans and sessions (cascade)', () => {
  const { db, scans, ali } = setup();
  scans.add('url', ali, 'x', urlResult);
  db.prepare('DELETE FROM users WHERE id = ?').run(ali);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM url_scans').get().n, 0);
});

test('combine takes the higher of rules and AI, and ignores a missing AI score', async () => {
  const { combine, aiScoreOf } = await import('./scans.js');
  assert.deepEqual(combine(20, null), { score: 20, label: 'Safe' });
  assert.deepEqual(combine(20, 85), { score: 85, label: 'Dangerous' });
  assert.deepEqual(combine(70, 10), { score: 70, label: 'Dangerous' });
  assert.equal(aiScoreOf({ riskScore: 10, verdict: 'Dangerous' }), 60);
  assert.equal(aiScoreOf({ riskScore: null, verdict: 'Suspicious' }), 30);
});

test('history shows the higher score once the AI has weighed in', () => {
  const { scans, ali, veli } = setup();
  const e = scans.add('url', ali, 'http://x.com', { score: 20, label: 'Safe', reasons: [] });
  assert.equal(scans.list(ali)[0].score, 20);

  assert.equal(scans.setAi(veli, e.id, { verdict: 'Dangerous', riskScore: 90 }), false); // başkasının kaydı
  assert.equal(scans.setAi(ali, e.id, { verdict: 'Dangerous', riskScore: 90 }), true);
  const item = scans.list(ali)[0];
  assert.equal(item.score, 90);
  assert.equal(item.label, 'Dangerous');
  assert.equal(item.localScore, 20);
  assert.equal(item.aiScore, 90);

  // AI düşük verirse kural puanı kalır
  const f = scans.add('sms', ali, 'hi', { score: 75, label: 'Dangerous', reasons: [], links: [] });
  scans.setAi(ali, f.id, { verdict: 'Safe', riskScore: 5 });
  assert.equal(scans.list(ali).find((x) => x.id === f.id).score, 75);
});

test('an old database without AI columns gets them added', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const os = await import('node:os'); const path = await import('node:path'); const fs = await import('node:fs');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'sentriola-')), 'old.db');
  const old = new DatabaseSync(file);
  old.exec('CREATE TABLE url_scans (id TEXT PRIMARY KEY, user_id INTEGER, input TEXT, score INTEGER, label TEXT, reasons TEXT, created_at TEXT)');
  old.close();
  const db = openDb(file);
  const cols = db.prepare('PRAGMA table_info(url_scans)').all().map((c) => c.name);
  assert.ok(cols.includes('ai_score') && cols.includes('ai_verdict'));
  db.close();
});

test('history is capped per user and the oldest scans are removed first', async () => {
  const db = openDb(':memory:');
  const auth = createAuth(db);
  auth.register('ali', 'secret1');
  auth.register('veli', 'secret2');
  const id = (n) => db.prepare('SELECT id FROM users WHERE username = ?').get(n).id;
  const scans = createScans(db, { maxPerUser: 3 });
  const ali = id('ali');
  scans.add('url', id('veli'), 'veli keeps this', urlResult);
  for (const input of ['one', 'two', 'three', 'four', 'five']) {
    scans.add(input === 'three' ? 'sms' : 'url', ali, input, input === 'three' ? smsResult : urlResult);
    await new Promise((r) => setTimeout(r, 3));
  }
  assert.deepEqual(scans.list(ali).map((e) => e.input), ['five', 'four', 'three']);
  assert.equal(scans.list(id('veli')).length, 1); // başka kullanıcı etkilenmez
});