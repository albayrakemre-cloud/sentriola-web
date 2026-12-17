import { randomUUID } from 'node:crypto';
import { labelFor } from './analyzer.js';

// the AI verdict also sets a minimum score
const MIN_SCORE = { Safe: 0, Suspicious: 30, Dangerous: 60 };

export function aiScoreOf(opinion) {
  return Math.max(opinion.riskScore ?? 0, MIN_SCORE[opinion.verdict] ?? 0);
}

// the higher of the rules score and the AI score counts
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

export const MAX_SCANS_PER_USER = 100;

// turns a database row into the object we send to the browser
function rowToEntry(type, row) {
  return {
    id: row.id,
    type,
    input: row.input,
    ...combine(row.score, row.ai_score),
    localScore: row.score,
    aiScore: row.ai_score,
    aiVerdict: row.ai_verdict,
    reasons: JSON.parse(row.reasons),
    ...(type === 'sms' ? { links: JSON.parse(row.links) } : {}),
    createdAt: row.created_at,
  };
}

// URL scans are saved in url_scans, SMS scans in sms_scans
export function createScans(db, { maxPerUser = MAX_SCANS_PER_USER } = {}) {
  const insertUrl = db.prepare(
    'INSERT INTO url_scans (id, user_id, input, score, label, reasons, created_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  const insertSms = db.prepare(
    'INSERT INTO sms_scans (id, user_id, input, score, label, reasons, links, created_at) ' +
      'VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const selectUrl = db.prepare('SELECT * FROM url_scans WHERE user_id = ?');
  const selectSms = db.prepare('SELECT * FROM sms_scans WHERE user_id = ?');
  const deleteUrl = db.prepare('DELETE FROM url_scans WHERE id = ? AND user_id = ?');
  const deleteSms = db.prepare('DELETE FROM sms_scans WHERE id = ? AND user_id = ?');
  const aiUrl = db.prepare('UPDATE url_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');
  const aiSms = db.prepare('UPDATE sms_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');

  // newest first
  function list(userId) {
    const urls = selectUrl.all(userId).map((row) => rowToEntry('url', row));
    const smss = selectSms.all(userId).map((row) => rowToEntry('sms', row));
    return [...urls, ...smss].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  // only the owner can delete, returns true if something was deleted
  function remove(userId, id) {
    return deleteUrl.run(id, userId).changes > 0 || deleteSms.run(id, userId).changes > 0;
  }

  return {
    list,
    remove,

    add(type, userId, input, result) {
      const e = makeEntry(type, input, result);
      if (type === 'url') {
        insertUrl.run(e.id, userId, e.input, e.score, e.label, JSON.stringify(e.reasons), e.createdAt);
      } else {
        const links = JSON.stringify(e.links ?? []);
        insertSms.run(e.id, userId, e.input, e.score, e.label, JSON.stringify(e.reasons), links, e.createdAt);
      }
      // keep only the newest scans
      list(userId).slice(maxPerUser).forEach((old) => remove(userId, old.id));
      return e;
    },

    setAi(userId, id, opinion) {
      const score = aiScoreOf(opinion);
      return (
        aiUrl.run(score, opinion.verdict, id, userId).changes > 0 ||
        aiSms.run(score, opinion.verdict, id, userId).changes > 0
      );
    },
  };
}