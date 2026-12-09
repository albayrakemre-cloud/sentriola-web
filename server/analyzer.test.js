import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeUrl, analyzeSms, labelFor, extractLinks } from './analyzer.js';

test('labelFor uses the 0-29 / 30-59 / 60-100 bands', () => {
  assert.equal(labelFor(0), 'Safe');
  assert.equal(labelFor(29), 'Safe');
  assert.equal(labelFor(30), 'Suspicious');
  assert.equal(labelFor(59), 'Suspicious');
  assert.equal(labelFor(60), 'Dangerous');
  assert.equal(labelFor(100), 'Dangerous');
});

test('normal https link is Safe', () => {
  const r = analyzeUrl('https://www.wikipedia.org');
  assert.equal(r.valid, true);
  assert.equal(r.score, 0);
  assert.equal(r.label, 'Safe');
});

test('http + IP + login word is flagged', () => {
  const r = analyzeUrl('http://192.168.1.5/login');
  assert.equal(r.valid, true);
  assert.ok(r.score >= 30);
  assert.ok(r.reasons.some((x) => x.includes('IP address')));
  assert.ok(r.reasons.some((x) => x.includes('HTTPS')));
});

test('classic phishing link is Dangerous', () => {
  const r = analyzeUrl('http://secure-bank-login-verify.example-support.com@192.168.0.9/verify');
  assert.equal(r.label, 'Dangerous');
  assert.equal(r.score <= 100, true);
  assert.ok(r.reasons.some((x) => x.includes('@')));
});

test('link shortener is detected', () => {
  const r = analyzeUrl('https://bit.ly/3abcXYZ');
  assert.ok(r.reasons.some((x) => x.includes('shortener')));
  assert.equal(r.label, 'Suspicious');
});

test('many subdomains and hyphens', () => {
  const r = analyzeUrl('https://a.b.c.my-fake-shop-site.com');
  assert.ok(r.reasons.some((x) => x.includes('subdomains')));
  assert.ok(r.reasons.some((x) => x.includes('hyphens')));
});

test('very long link is flagged', () => {
  const r = analyzeUrl('https://example.com/' + 'a'.repeat(80));
  assert.ok(r.reasons.some((x) => x.includes('very long')));
});

test('invalid URL input is rejected', () => {
  assert.equal(analyzeUrl('').valid, false);
  assert.equal(analyzeUrl('hello world').valid, false);
  assert.equal(analyzeUrl('notalink').valid, false);
  assert.equal(analyzeUrl('ftp://example.com').valid, false);
});

test('link without a scheme is accepted', () => {
  assert.equal(analyzeUrl('example.com/page').valid, true);
});

test('normal SMS is Safe', () => {
  const r = analyzeSms('Hi, are we still meeting for lunch tomorrow?');
  assert.equal(r.valid, true);
  assert.equal(r.label, 'Safe');
  assert.equal(r.score, 0);
});

test('delivery scam SMS is Dangerous', () => {
  const r = analyzeSms(
    'Your parcel is waiting. Act now or your account will be blocked: http://bit.ly/pay-now and send the verification code.'
  );
  assert.equal(r.label, 'Dangerous');
  assert.equal(r.links.length, 1);
  assert.ok(r.reasons.length >= 3);
});

test('prize scam SMS with a suspicious link is Dangerous', () => {
  const r = analyzeSms('Congratulations! You won a prize. Enter your password now: www.prize-claim.com');
  assert.equal(r.label, 'Dangerous');
});

test('plural forms are matched too', () => {
  const r = analyzeSms('Claim your prizes today');
  assert.ok(r.reasons.some((x) => x.includes('Prize or money offer')));
});

test('word boundaries avoid false matches', () => {
  const r = analyzeSms('I love pinterest and freedom');
  assert.equal(r.score, 0);
});

test('empty SMS is rejected', () => {
  assert.equal(analyzeSms('   ').valid, false);
});

test('extractLinks strips trailing punctuation and removes duplicates', () => {
  const links = extractLinks('See https://a.com/x, and https://a.com/x. Also bit.ly/abc!');
  assert.deepEqual(links, ['https://a.com/x', 'bit.ly/abc']);
});

test('score never goes above 100', () => {
  const r = analyzeSms(
    'Congratulations you won a prize! Act now, send your password and OTP at http://1.2.3.4/login-verify-bank'
  );
  assert.equal(r.score, 100);
});