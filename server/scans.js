import { randomUUID } from 'node:crypto';
import { labelFor } from './analyzer.js';

const VERDICT_FLOOR = { Safe: 0, Suspicious: 30, Dangerous: 60 };

export function aiScoreOf(opinion) {
  return Math.max(opinion.riskScore ?? 0, VERDICT_FLOOR[opinion.verdict] ?? 0);
}

export function combine(localScore, aiScore) {
  const score = aiScore == null ? localScore : Math.max(localScore, aiScore);
  return { score, label: labelFor(score) };
}

export function makeEntry(type, input, result) {
  return {
    id: randomUUID(),
    type,
    input,
    score: result.score,
    label: result.label,
    reasons: result.reasons,
    ...(result.links ? { links: result.links } : {}),
    createdAt: new Date().toISOString(),
  };
}

export function createScans(db) {
  const insertUrl = db.prepare(
    `INSERT INTO url_scans (id, user_id, input, score, label, reasons, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const insertSms = db.prepare(
    `INSERT INTO sms_scans (id, user_id, input, score, label, reasons, links, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const listUrl = db.prepare('SELECT * FROM url_scans WHERE user_id = ?');
  const listSms = db.prepare('SELECT * FROM sms_scans WHERE user_id = ?');
  const deleteUrl = db.prepare('DELETE FROM url_scans WHERE id = ? AND user_id = ?');
  const deleteSms = db.prepare('DELETE FROM sms_scans WHERE id = ? AND user_id = ?');

  const setAiUrl = db.prepare('UPDATE url_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');
  const setAiSms = db.prepare('UPDATE sms_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');

  const fromRow = (type) => (row) => ({
    id: row.id,
    type,
    input: row.input,
    ...combine(row.score, row.ai_score),
    localScore: row.score,
    localLabel: row.label,
    aiScore: row.ai_score,
    aiVerdict: row.ai_verdict,
    reasons: JSON.parse(row.reasons),
    ...(type === 'sms' ? { links: JSON.parse(row.links) } : {}),
    createdAt: row.created_at,
  });

  return {
    add(type, userId, input, result) {
      const e = makeEntry(type, input, result);
      if (type === 'url') {
        insertUrl.run(e.id, userId, e.input, e.score, e.label, JSON.stringify(e.reasons), e.createdAt);
      } else {
        insertSms.run(
          e.id, userId, e.input, e.score, e.label,
          JSON.stringify(e.reasons), JSON.stringify(e.links ?? []), e.createdAt
        );
      }
      return e;
    },

    list(userId) {
      return [...listUrl.all(userId).map(fromRow('url')), ...listSms.all(userId).map(fromRow('sms'))]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
    },

    setAi(userId, id, opinion) {
      const score = aiScoreOf(opinion);
      return (
        setAiUrl.run(score, opinion.verdict, id, userId).changes > 0 ||
        setAiSms.run(score, opinion.verdict, id, userId).changes > 0
      );
    },

    remove(userId, id) {
      return deleteUrl.run(id, userId).changes > 0 || deleteSms.run(id, userId).changes > 0;
    },
  };
}