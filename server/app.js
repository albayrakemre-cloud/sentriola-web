import express from 'express';
import { randomUUID } from 'node:crypto';
import { analyzeUrl, analyzeSms } from './analyzer.js';

export function createApp() {
  const app = express();
  app.use(express.json());

  const history = [];

  function save(type, input, result) {
    const entry = {
      id: randomUUID(),
      type,
      input,
      score: result.score,
      label: result.label,
      reasons: result.reasons,
      ...(result.links ? { links: result.links } : {}),
      createdAt: new Date().toISOString(),
    };
    history.unshift(entry);
    return entry;
  }

  app.post('/api/analyze/url', (req, res) => {
    const url = req.body?.url;
    if (typeof url !== 'string' || !url.trim()) {
      return res.status(400).json({ error: 'Please enter a link.' });
    }
    const result = analyzeUrl(url);
    if (!result.valid) return res.status(400).json({ error: result.error });
    res.status(201).json(save('url', url.trim(), result));
  });

  app.post('/api/analyze/sms', (req, res) => {
    const text = req.body?.text;
    if (typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Please enter the message text.' });
    }
    const result = analyzeSms(text);
    if (!result.valid) return res.status(400).json({ error: result.error });
    res.status(201).json(save('sms', text.trim(), result));
  });

  app.get('/api/history', (req, res) => {
    res.json(history);
  });

  app.delete('/api/history/:id', (req, res) => {
    const index = history.findIndex((h) => h.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: 'History item not found.' });
    }
    history.splice(index, 1);
    res.json({ success: true });
  });
  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Unknown API route.' });
  });

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ error: 'Invalid JSON in request body.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  });

  return app;
}