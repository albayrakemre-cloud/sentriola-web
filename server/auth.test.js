import test from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from './db.js';
import { createAuth, validateCredentials } from './auth.js';

const newAuth = () => {
  const db = openDb(':memory:');
  return { db, auth: createAuth(db) };
};

test('validateCredentials accepts good input and rejects bad input', () => {
  assert.equal(validateCredentials('emre_1', 'secret1'), null);
  assert.ok(validateCredentials('ab', 'secret1'));
  assert.ok(validateCredentials('has space', 'secret1'));
  assert.ok(validateCredentials('emre', '123'));
  assert.ok(validateCredentials(undefined, 'secret1'));
});

test('register then login works and returns a token', () => {
  const { auth } = newAuth();
  const reg = auth.register('emre', 'secret1');
  assert.equal(reg.ok, true);
  assert.equal(auth.getUser(reg.token).username, 'emre');

  const login = auth.login('emre', 'secret1');
  assert.equal(login.ok, true);
  assert.equal(auth.getUser(login.token).username, 'emre');
});

test('duplicate usernames are rejected, case-insensitive', () => {
  const { auth } = newAuth();
  auth.register('Emre', 'secret1');
  const again = auth.register('emre', 'other123');
  assert.equal(again.ok, false);
  assert.equal(again.status, 409);
});

test('login is case-insensitive for the username', () => {
  const { auth } = newAuth();
  auth.register('Emre', 'secret1');
  assert.equal(auth.login('EMRE', 'secret1').ok, true);
});

test('wrong password and unknown user both give 401', () => {
  const { auth } = newAuth();
  auth.register('emre', 'secret1');
  assert.equal(auth.login('emre', 'wrongpass').status, 401);
  assert.equal(auth.login('nobody', 'secret1').status, 401);
});

test('invalid registration gives 400', () => {
  const { auth } = newAuth();
  assert.equal(auth.register('ab', 'secret1').status, 400);
});

test('logout invalidates the token', () => {
  const { auth } = newAuth();
  const { token } = auth.register('emre', 'secret1');
  auth.logout(token);
  assert.equal(auth.getUser(token), null);
});

test('unknown or empty token has no user', () => {
  const { auth } = newAuth();
  assert.equal(auth.getUser('nope'), null);
  assert.equal(auth.getUser(null), null);
});

test('password and token are never stored in plain text', () => {
  const { db, auth } = newAuth();
  const { token } = auth.register('emre', 'secret1');
  const user = db.prepare('SELECT password_hash FROM users').get();
  assert.ok(!user.password_hash.includes('secret1'));
  const session = db.prepare('SELECT token_hash FROM sessions').get();
  assert.notEqual(session.token_hash, token);
});

test('sessions survive a new auth object on the same database', () => {
  const { db, auth } = newAuth();
  const { token } = auth.register('emre', 'secret1');
  assert.equal(createAuth(db).getUser(token).username, 'emre');
});

test('a session stops working after it expires', () => {
  const db = openDb(':memory:');
  let t = Date.parse('2026-12-01T10:00:00Z');
  const auth = createAuth(db, { ttlMs: 1000, now: () => t });
  const { token } = auth.register('emre', 'secret1');
  t += 999;
  assert.equal(auth.getUser(token).username, 'emre');
  t += 2;
  assert.equal(auth.getUser(token), null);
});

test('expired sessions are removed from the database when someone logs in', () => {
  const db = openDb(':memory:');
  let t = Date.parse('2026-12-01T10:00:00Z');
  const auth = createAuth(db, { ttlMs: 1000, now: () => t });
  auth.register('emre', 'secret1');
  t += 5000;
  auth.login('emre', 'secret1');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
});