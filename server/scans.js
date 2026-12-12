import { randomUUID } from 'node:crypto';
import { labelFor } from './analyzer.js';

// AI "Suspicious" dedi ama düşük puan verdiyse bile en az bu etiketin alt sınırı kadar sayılır.
const VERDICT_FLOOR = { Safe: 0, Suspicious: 30, Dangerous: 60 };

// AI'ın görüşünü 0-100 tek bir puana çevirir.
export function aiScoreOf(opinion) {
  return Math.max(opinion.riskScore ?? 0, VERDICT_FLOOR[opinion.verdict] ?? 0);
}

// Kural puanı ile AI puanından yüksek olanı seçer (en kötü senaryo).
// AI henüz sorulmadıysa (aiScore boş) sadece kural puanı geçerlidir.
export function combine(localScore, aiScore) {
  const score = aiScore == null ? localScore : Math.max(localScore, aiScore);
  return { score, label: labelFor(score) };
}

// Bir analiz sonucunu istemciye gönderilecek kayıt biçimine çevirir.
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

// URL ve SMS taramaları ayrı tablolarda (url_scans, sms_scans) saklanır.
// Kullanıcı başına en fazla bu kadar tarama saklanır, fazlası en eskiden başlayarak silinir.
export const MAX_SCANS_PER_USER = 100;

export function createScans(db, { maxPerUser = MAX_SCANS_PER_USER } = {}) {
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

  const countUrl = db.prepare('SELECT COUNT(*) AS n FROM url_scans WHERE user_id = ?');
  const countSms = db.prepare('SELECT COUNT(*) AS n FROM sms_scans WHERE user_id = ?');
  const oldestUrl = db.prepare('SELECT id, created_at FROM url_scans WHERE user_id = ? ORDER BY created_at LIMIT 1');
  const oldestSms = db.prepare('SELECT id, created_at FROM sms_scans WHERE user_id = ? ORDER BY created_at LIMIT 1');

  // İki tablodaki toplam kayıt sınırı aşarsa en eskileri siler.
  function prune(userId) {
    while (countUrl.get(userId).n + countSms.get(userId).n > maxPerUser) {
      const u = oldestUrl.get(userId);
      const s = oldestSms.get(userId);
      if (u && (!s || u.created_at <= s.created_at)) deleteUrl.run(u.id, userId);
      else deleteSms.run(s.id, userId);
    }
  }

  const setAiUrl = db.prepare('UPDATE url_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');
  const setAiSms = db.prepare('UPDATE sms_scans SET ai_score = ?, ai_verdict = ? WHERE id = ? AND user_id = ?');

  // score/label = ikisinin en yükseği. localScore/aiScore ayrıca verilir, ekranda dağılım gösterilebilsin.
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
    // Kaydı veritabanına yazar ve istemciye gönderilecek halini döner.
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
      prune(userId);
      return e;
    },

    // Kullanıcının tüm taramaları, en yeni en üstte.
    list(userId) {
      return [...listUrl.all(userId).map(fromRow('url')), ...listSms.all(userId).map(fromRow('sms'))]
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
    },

    // AI görüşünü kullanıcının kendi kaydına yazar. Kayıt bulunduysa true döner.
    setAi(userId, id, opinion) {
      const score = aiScoreOf(opinion);
      return (
        setAiUrl.run(score, opinion.verdict, id, userId).changes > 0 ||
        setAiSms.run(score, opinion.verdict, id, userId).changes > 0
      );
    },

    // Sadece kendi kaydını siler. Silindiyse true döner.
    remove(userId, id) {
      return deleteUrl.run(id, userId).changes > 0 || deleteSms.run(id, userId).changes > 0;
    },
  };
}