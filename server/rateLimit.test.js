import test from 'node:test';
import assert from 'node:assert/strict';
import { createRateLimiter } from './rateLimit.js';

// Sahte istek/cevap nesneleri
function run(limiter, req) {
  const out = { status: 200, headers: {}, body: null, passed: false };
  const res = {
    set(k, v) { out.headers[k] = v; return res; },
    status(c) { out.status = c; return res; },
    json(b) { out.body = b; return res; },
  };
  limiter(req, res, () => { out.passed = true; });
  return out;
}

test('allows requests up to the limit, then answers 429 with Retry-After', () => {
  let t = 1000;
  const limiter = createRateLimiter({ max: 3, now: () => t });
  for (let i = 0; i < 3; i++) assert.equal(run(limiter, { ip: 'a' }).passed, true);
  const blocked = run(limiter, { ip: 'a' });
  assert.equal(blocked.passed, false);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers['Retry-After'], '60');
  assert.match(blocked.body.error, /Try again in 60 seconds/);
});

test('each key has its own counter', () => {
  const limiter = createRateLimiter({ max: 1, now: () => 0 });
  assert.equal(run(limiter, { ip: 'a' }).passed, true);
  assert.equal(run(limiter, { ip: 'b' }).passed, true);
  assert.equal(run(limiter, { ip: 'a' }).passed, false);
});

test('requests are allowed again after the window passes', () => {
  let t = 0;
  const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: () => t });
  assert.equal(run(limiter, { ip: 'a' }).passed, true);
  assert.equal(run(limiter, { ip: 'a' }).passed, false);
  t = 1001;
  assert.equal(run(limiter, { ip: 'a' }).passed, true);
});

test('blocked requests do not extend the block', () => {
  let t = 0;
  const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: () => t });
  run(limiter, { ip: 'a' });
  t = 900; run(limiter, { ip: 'a' }); // engellendi, sayılmaz
  t = 1001;
  assert.equal(run(limiter, { ip: 'a' }).passed, true);
});