const SETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{};:,.?',
};

const SIMILAR = 'O0oIl1|';

function randomInt(max) {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do {
    crypto.getRandomValues(buf);
  } while (buf[0] >= limit);
  return buf[0] % max;
}

function activeSets(options) {
  return Object.keys(SETS)
    .filter((key) => options[key])
    .map((key) =>
      options.excludeSimilar
        ? [...SETS[key]].filter((c) => !SIMILAR.includes(c)).join('')
        : SETS[key]
    );
}

export function generatePassword(length, options) {
  const sets = activeSets(options);
  if (sets.length === 0) return '';

  const all = sets.join('');
  const chars = sets.map((set) => set[randomInt(set.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);

  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.slice(0, length).join('');
}

export function passwordStrength(length, options) {
  const poolSize = activeSets(options).join('').length;
  if (poolSize === 0) return { level: 0, label: 'None' };
  const bits = length * Math.log2(poolSize);
  if (bits < 40) return { level: 1, label: 'Weak' };
  if (bits < 60) return { level: 2, label: 'Fair' };
  if (bits < 80) return { level: 3, label: 'Good' };
  return { level: 4, label: 'Strong' };
}