import { useCallback, useEffect, useState } from 'react';
import StrengthMeter from '../components/StrengthMeter.jsx';
import { generatePassword, passwordStrength } from '../utils/password.js';

const MIN = 8;
const MAX = 32;

const OPTION_LABELS = [
  ['uppercase', 'Uppercase letters (A-Z)'],
  ['lowercase', 'Lowercase letters (a-z)'],
  ['numbers', 'Numbers (0-9)'],
  ['symbols', 'Symbols (!@#$…)'],
  ['excludeSimilar', 'Exclude similar characters (O/0, l/1)'],
];

export default function PasswordGenerator() {
  const [length, setLength] = useState(16);
  const [options, setOptions] = useState({
    uppercase: true,
    lowercase: true,
    numbers: true,
    symbols: true,
    excludeSimilar: false,
  });
  const [password, setPassword] = useState('');
  const [copied, setCopied] = useState(false);

  const refresh = useCallback(() => {
    setPassword(generatePassword(length, options));
    setCopied(false);
  }, [length, options]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const clampLength = (n) => Math.min(MAX, Math.max(MIN, n));

  const typeKeys = ['uppercase', 'lowercase', 'numbers', 'symbols'];
  const activeTypes = typeKeys.filter((k) => options[k]).length;

  function toggle(key) {
    if (typeKeys.includes(key) && options[key] && activeTypes === 1) return;
    setOptions((o) => ({ ...o, [key]: !o[key] }));
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      alert('Could not copy. Please select the password and copy it manually.');
    }
  }

  const strength = passwordStrength(length, options);

  return (
    <div className="page">
      <h1>Password Generator</h1>
      <p className="muted">Passwords are created in your browser and are never sent to the server.</p>

      <div className="card">
        <div className="password-box">
          <code className="password-text">{password}</code>
          <button className="btn btn-ghost" onClick={refresh} aria-label="Generate new password">
            Refresh
          </button>
          <button className="btn btn-primary" onClick={copy}>
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>

        <StrengthMeter level={strength.level} label={strength.label} />

        <div className="length-row">
          <label htmlFor="length">Length: <strong>{length}</strong></label>
          <button
            className="btn btn-ghost"
            onClick={() => setLength((l) => clampLength(l - 1))}
            aria-label="Decrease length"
          >
            −
          </button>
          <input
            id="length"
            type="range"
            min={MIN}
            max={MAX}
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
          />
          <button
            className="btn btn-ghost"
            onClick={() => setLength((l) => clampLength(l + 1))}
            aria-label="Increase length"
          >
            +
          </button>
        </div>

        <ul className="options">
          {OPTION_LABELS.map(([key, text]) => (
            <li key={key}>
              <label className="switch">
                <input type="checkbox" checked={options[key]} onChange={() => toggle(key)} />
                <span>{text}</span>
              </label>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}