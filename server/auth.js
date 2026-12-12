import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

// Kullanıcı adı ve şifre kuralları.
export function validateCredentials(username, password) {
  if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return 'Username must be 3-20 characters: letters, numbers or underscore.';
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
    return 'Password must be between 6 and 100 characters.';
  }
  return null;
}

// Şifre asla düz metin saklanmaz. Rastgele bir "salt" ile scrypt hash'i üretilir.
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = scryptSync(password, salt, 64);
  return timingSafeEqual(Buffer.from(hash, 'hex'), candidate);
}

// Token'ın kendisi değil, SHA-256 özeti veritabanında saklanır.
// Veritabanı sızsa bile token'lar kullanılamaz.
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

// Oturum 7 gün sonra kendiliğinden geçersiz olur.
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function createAuth(db, { ttlMs = SESSION_TTL_MS, now = Date.now } = {}) {
  const findUser = db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?');
  const insertUser = db.prepare(
    'INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)'
  );
  const insertSession = db.prepare(
    'INSERT INTO sessions (token_hash, user_id, created_at) VALUES (?, ?, ?)'
  );
  const deleteSession = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
  const findBySession = db.prepare(
    `SELECT u.id, u.username
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.created_at > ?`
  );
  const deleteExpired = db.prepare('DELETE FROM sessions WHERE created_at <= ?');

  const cutoff = () => new Date(now() - ttlMs).toISOString();

  function startSession(userId) {
    const token = randomBytes(32).toString('hex');
    deleteExpired.run(cutoff()); // süresi dolan oturumları temizler
    insertSession.run(hashToken(token), userId, new Date(now()).toISOString());
    return token;
  }

  return {
    register(username, password) {
      const error = validateCredentials(username, password);
      if (error) return { ok: false, status: 400, error };
      if (findUser.get(username)) {
        return { ok: false, status: 409, error: 'That username is already taken.' };
      }
      const { lastInsertRowid } = insertUser.run(
        username,
        hashPassword(password),
        new Date().toISOString()
      );
      const id = Number(lastInsertRowid);
      return { ok: true, username, token: startSession(id) };
    },

    login(username, password) {
      const user = typeof username === 'string' ? findUser.get(username) : undefined;
      if (!user || typeof password !== 'string' || !verifyPassword(password, user.password_hash)) {
        return { ok: false, status: 401, error: 'Wrong username or password.' };
      }
      return { ok: true, username: user.username, token: startSession(user.id) };
    },

    logout(token) {
      deleteSession.run(hashToken(token));
    },

    // Geçerli token için { id, username }, yoksa null döner.
    getUser(token) {
      return token ? findBySession.get(hashToken(token), cutoff()) ?? null : null;
    },
  };
}