export const SHORTENERS = [
  'bit.ly', 'tinyurl.com', 't.co', 'goo.gl', 'is.gd',
  'ow.ly', 'cutt.ly', 'rb.gy', 'shorturl.at', 'buff.ly',
];

const URL_KEYWORDS = [
  'login', 'verify', 'secure', 'bank',
  'account', 'update', 'confirm', 'password',
];

export function labelFor(score) {
  if (score >= 60) return 'Dangerous';
  if (score >= 30) return 'Suspicious';
  return 'Safe';
}

function finish(points, reasons) {
  const score = Math.min(100, points);
  return {
    score,
    label: labelFor(score),
    reasons: reasons.length ? reasons : ['No warning signs were found.'],
  };
}

// ---------- URL ----------

function parseUrl(raw) {
  const text = raw.trim();
  if (!text || /\s/.test(text)) return null;
  const hasScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text);
  let url;
  try {
    url = new URL(hasScheme ? text : `http://${text}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const host = url.hostname;
  const looksLikeHost = host.includes('.') || host.startsWith('[');
  if (!looksLikeHost) return null;
  return { url, hasScheme, text };
}

function isIpHost(host) {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
}

export function analyzeUrl(raw) {
  const parsed = parseUrl(String(raw ?? ''));
  if (!parsed) {
    return { valid: false, error: 'Please enter a valid link, for example https://example.com' };
  }

  const { url, hasScheme, text } = parsed;
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const reasons = [];
  let points = 0;
  const add = (p, reason) => {
    points += p;
    reasons.push(reason);
  };

  if (hasScheme && url.protocol === 'http:') {
    add(20, 'The link does not use HTTPS (the connection is not encrypted).');
  }
  if (isIpHost(host)) {
    add(30, 'The link uses an IP address instead of a domain name.');
  }
  if (url.username || url.password) {
    add(25, 'The link contains an @ sign, which can hide the real destination.');
  }
  if (text.length > 75) {
    add(10, `The address is very long (${text.length} characters).`);
  }

  const lower = text.toLowerCase();
  const found = URL_KEYWORDS.filter((k) => lower.includes(k));
  if (found.length) {
    add(Math.min(24, found.length * 8), `Suspicious words in the link: ${found.join(', ')}.`);
  }

  const hyphens = (host.match(/-/g) || []).length;
  if (hyphens >= 3) {
    add(10, `The domain contains many hyphens (${hyphens}).`);
  }
  if (!isIpHost(host) && host.split('.').length >= 5) {
    add(10, 'The domain has many subdomains.');
  }
  if (SHORTENERS.includes(host)) {
    add(30, `The link uses a known link shortener (${host}), so the real destination is hidden.`);
  }

  return { valid: true, ...finish(points, reasons) };
}
// ---------- SMS ----------

function termRegex(term) {
  const prefixOnly = term.endsWith('*');
  const core = (prefixOnly ? term.slice(0, -1) : term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?<![\\p{L}\\p{N}])${core}${prefixOnly ? '' : '(?![\\p{L}\\p{N}])'}`, 'u');
}

function findTerm(text, terms) {
  for (const term of terms) {
    if (termRegex(term).test(text)) return term.replace('*', '');
  }
  return null;
}

const SMS_RULES = [
  {
    id: 'urgent',
    points: 20,
    label: 'Urgent or threatening wording',
    terms: [
      'act now', 'urgent', 'immediately', 'last chance', 'final notice',
      'account will be blocked', 'account will be suspended', 'within 24 hours',
      'acil*', 'hemen', 'son şans', 'son gün', 'bloke*', 'askıya*',
    ],
  },
  {
    id: 'prize',
    points: 25,
    label: 'Prize or money offer',
    terms: [
      'congratulations', 'you won', 'winner', 'prize', 'free gift', 'free',
      'reward', 'cash', 'lottery', 'tebrikler', 'kazand*', 'ödül*', 'hediye*',
      'çekiliş*', 'ikramiye*',
    ],
  },
  {
    id: 'secret',
    points: 30,
    label: 'Request for codes or personal information',
    terms: [
      'verification code', 'security code', 'otp', 'password', 'pin', 'cvv',
      'card number', 'iban', 'tc kimlik', 'şifre*', 'doğrulama kod*', 'kod*',
      'kart bilgi*',
    ],
  },
];

const LINK_REGEX =
  /(?:https?:\/\/|www\.)[^\s<>"']+|\b(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|ow\.ly|cutt\.ly|rb\.gy|shorturl\.at|buff\.ly)\/[^\s<>"']+/gi;

export function extractLinks(text) {
  const matches = text.match(LINK_REGEX) || [];
  const cleaned = matches.map((m) => m.replace(/[.,;:!?)\]]+$/, ''));
  return [...new Set(cleaned)];
}

export function analyzeSms(raw) {
  const text = String(raw ?? '').trim();
  if (!text) {
    return { valid: false, error: 'Please enter the message text.' };
  }
  if (text.length > 5000) {
    return { valid: false, error: 'The message is too long (maximum 5000 characters).' };
  }

  const lower = text.toLowerCase().replace(/i̇/g, 'i');
  const reasons = [];
  let points = 0;

  for (const rule of SMS_RULES) {
    const hit = findTerm(lower, rule.terms);
    if (hit) {
      points += rule.points;
      reasons.push(`${rule.label} (found: "${hit}").`);
    }
  }

  const links = extractLinks(text).map((link) => {
    const result = analyzeUrl(link);
    return result.valid
      ? { url: link, score: result.score, label: result.label, reasons: result.reasons }
      : { url: link, score: 0, label: 'Safe', reasons: ['The link could not be analysed.'] };
  });

  if (links.length) {
    points += 20;
    reasons.push(`The message contains a link (${links.length}).`);
    if (links.some((l) => l.score >= 30)) {
      points += 10;
      reasons.push('At least one link in the message looks suspicious.');
    }
  }

  return { valid: true, ...finish(points, reasons), links };
}