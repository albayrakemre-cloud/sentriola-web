import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export function validateCredentials(username, password) {
  if (typeof username !== 'string' || !/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return 'Username must be 3-20 characters: letters, numbers or underscore.';
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 100) {
    return 'Password must be between 6 and 100 characters.';
  }
  return null;
}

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

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

export function createAuth(db) {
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
      WHERE s.token_hash = ?`
  );

  function startSession(userId) {
    const token = randomBytes(32).toString('hex');
    insertSession.run(hashToken(token), userId, new Date().toISOString());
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

    getUser(token) {
      return token ? findBySession.get(hashToken(token)) ?? null : null;
    },
  };
}