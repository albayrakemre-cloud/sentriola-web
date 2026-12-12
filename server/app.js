import express from 'express';
import { analyzeUrl, analyzeSms } from './analyzer.js';
import { createAuth } from './auth.js';
import { openDb } from './db.js';
import { createRateLimiter } from './rateLimit.js';
import { aiScoreOf, combine, createScans, makeEntry } from './scans.js';


export function createApp({
  db = openDb(':memory:'),
  gemini = null,
  limits = {},
} = {}) {
  const app = express();

  app.disable('x-powered-by');


  app.use((req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Cache-Control': 'no-store',
    });
    next();
  });

  app.use(express.json({ limit: '10kb' }));

  app.use(createRateLimiter({ max: limits.general ?? 100, message: 'Too many requests.' }));

  const loginLimiter = createRateLimiter({
    max: limits.login ?? 5,
    message: 'Too many login attempts.',
    keyFn: (req) => String(req.body?.username ?? '').toLowerCase() || req.ip,
  });

  const registerLimiter = createRateLimiter({
    max: limits.register ?? 5,
    message: 'Too many sign-ups.',
  });

  const auth = createAuth(db);
  const scans = createScans(db);

  app.use((req, res, next) => {
    const header = req.headers.authorization || '';
    req.token = header.startsWith('Bearer ') ? header.slice(7) : null;
    req.user = auth.getUser(req.token); // { id, username } veya null
    next();
  });

  function requireLogin(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Please log in first.' });
    }
    next();
  }
  function record(type, input, result, user) {
    return user ? scans.add(type, user.id, input, result) : makeEntry(type, input, result);
  }

  app.post('/api/auth/register', registerLimiter, (req, res) => {
    const { username, password } = req.body ?? {};
    const result = auth.register(username, password);
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    res.status(201).json({ username: result.username, token: result.token });
  });

  app.post('/api/auth/login', loginLimiter, (req, res) => {
    const { username, password } = req.body ?? {};
    const result = auth.login(username, password);
    if (!result.ok) return res.status(result.status).json({ error: result.error });
    res.json({ username: result.username, token: result.token });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (req.token) auth.logout(req.token);
    res.json({ success: true });
  });

  app.post('/api/analyze/url', (req, res) => {
    const url = req.body?.url;
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Please enter a link.' });
    }
    const result = analyzeUrl(url);
    if (!result.valid) return res.status(400).json({ error: result.error });
    res.status(201).json(record('url', url.trim(), result, req.user));
  });

  app.post('/api/analyze/sms', (req, res) => {
    const text = req.body?.text;
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Please enter the message text.' });
    }
    const result = analyzeSms(text);
    if (!result.valid) return res.status(400).json({ error: result.error });
    res.status(201).json(record('sms', text.trim(), result, req.user));
  });

  app.get('/api/history', requireLogin, (req, res) => {
    res.json(scans.list(req.user.id));
  });

  app.delete('/api/history/:id', requireLogin, (req, res) => {
    if (!scans.remove(req.user.id, req.params.id)) {
      return res.status(404).json({ error: 'History item not found.' });
    }
    res.json({ success: true });
  });

  const aiCalls = new Map(); // kullanıcı id -> son isteklerin zamanları
  app.post('/api/ai/review', requireLogin, async (req, res) => {
    if (!gemini) {
      return res.status(503).json({ error: 'AI analysis is not configured on the server.' });
    }
    const { type, text, scanId, localScore } = req.body ?? {};
    if (!['url', 'sms'].includes(type) || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Please send a type (url or sms) and some text.' });
    }
    if (text.length > 2000) {
      return res.status(400).json({ error: 'The text is too long for AI analysis.' });
    }

    const now = Date.now();
    const recent = (aiCalls.get(req.user.id) ?? []).filter((t) => now - t < 60_000);
    if (recent.length >= 10) {
      return res.status(429).json({ error: 'Too many AI requests. Please wait a minute.' });
    }
    aiCalls.set(req.user.id, [...recent, now]);

    try {
      const opinion = await gemini.review(type, text.trim());
      if (typeof scanId === 'string') scans.setAi(req.user.id, scanId, opinion);
      const aiScore = aiScoreOf(opinion);
      const local = Number.isFinite(localScore) ? Math.min(100, Math.max(0, localScore)) : null;
      res.json({ ...opinion, aiScore, overall: local === null ? null : combine(local, aiScore) });
    } catch (err) {
      res.status(502).json({ error: err.message || 'AI analysis failed.' });
    }
  });

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Unknown API route.' });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ error: 'Request body is too large.' });
    }
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON in request body.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  });

  return app;
}