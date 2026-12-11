import test from 'node:test';
import assert from 'node:assert/strict';
import { createGemini, parseOpinion } from './gemini.js';

const reply = (obj, status = 200) => async () => ({
  ok: status < 400,
  status,
  json: async () => obj,
});
const wrap = (text) => ({ candidates: [{ content: { parts: [{ text }] } }] });

test('createGemini returns null without a key or model', () => {
  assert.equal(createGemini({}), null);
  assert.equal(createGemini({ apiKey: 'k' }), null);
  assert.equal(createGemini({ model: 'm' }), null);
});

test('parseOpinion accepts a valid answer and clamps the score', () => {
  const r = parseOpinion(JSON.stringify({ verdict: 'Dangerous', risk_score: 150, red_flags: ['a', 5, 'b'], explanation: 'bad' }));
  assert.equal(r.verdict, 'Dangerous');
  assert.equal(r.riskScore, 100);
  assert.deepEqual(r.redFlags, ['a', 'b']);
});

test('parseOpinion accepts JSON inside a code fence', () => {
  const r = parseOpinion('```json\n{"verdict":"Safe","risk_score":3,"red_flags":[],"explanation":"ok"}\n```');
  assert.equal(r.verdict, 'Safe');
});

test('parseOpinion rejects bad answers', () => {
  assert.throws(() => parseOpinion('not json'));
  assert.throws(() => parseOpinion(JSON.stringify({ verdict: 'Maybe' })));
  assert.throws(() => parseOpinion(undefined));
});

test('review sends the key in a header, not in the URL, and returns the opinion', async () => {
  let seen;
  const fetchFn = async (url, options) => {
    seen = { url, options };
    return reply(wrap(JSON.stringify({ verdict: 'Suspicious', risk_score: 55, red_flags: ['x'], explanation: 'hmm' })))();
  };
  const gemini = createGemini({ apiKey: 'SECRET', model: 'test-model', fetchFn });
  const r = await gemini.review('url', 'http://example.com');
  assert.equal(r.verdict, 'Suspicious');
  assert.ok(seen.url.includes('test-model:generateContent'));
  assert.ok(!seen.url.includes('SECRET'));
  assert.equal(seen.options.headers['x-goog-api-key'], 'SECRET');
  assert.ok(JSON.parse(seen.options.body).contents[0].parts[0].text.includes('http://example.com'));
});

test('review gives friendly errors', async () => {
  const mk = (fetchFn) => createGemini({ apiKey: 'k', model: 'm', fetchFn });
  await assert.rejects(mk(reply({}, 429)).review('sms', 'hi'), /quota/);
  await assert.rejects(mk(reply({}, 500)).review('sms', 'hi'), /500/);
  await assert.rejects(mk(async () => { throw new Error('network'); }).review('sms', 'hi'), /Could not reach/);
  await assert.rejects(mk(reply(wrap('garbage'))).review('sms', 'hi'), /unexpected/);
});