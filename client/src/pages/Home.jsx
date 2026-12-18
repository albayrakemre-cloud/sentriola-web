import { Link } from 'react-router-dom';

const tools = [
  { to: '/url', title: 'URL Checker', text: 'Paste a link and see how risky it looks, with the reasons.', action: 'Open URL Checker' },
  { to: '/sms', title: 'SMS Checker', text: 'Paste a message and find the scam warning signs inside it.', action: 'Open SMS Checker' },
  { to: '/password', title: 'Password Generator', text: 'Create a strong random password in one click.', action: 'Open Password Generator' },
];

const bands = [
  { range: '0 - 29', label: 'Safe', text: 'No clear warning signs were found.' },
  { range: '30 - 59', label: 'Suspicious', text: 'Some warning signs. Be careful.' },
  { range: '60 - 100', label: 'Dangerous', text: 'Many warning signs. Do not trust it.' },
];

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>
          Sentriola<span className="accent">Web</span>
        </h1>
        <p>
          Check whether a link or an SMS message looks dangerous, and create strong passwords.
        </p>
      </section>

      <section className="grid-3">
        {tools.map((t) => (
          <Link key={t.to} to={t.to} className="card tool-card">
            <h2>{t.title}</h2>
            <p className="muted">{t.text}</p>
            <span className="tool-action">{t.action} →</span>
          </Link>
        ))}
      </section>

      <section className="scoring">
        <h2>How scoring works</h2>
        <p className="muted">
          Every warning sign adds points, up to a maximum of 100. The total decides the label.
        </p>
        <div className="score-bar" aria-hidden="true">
          <span className="seg seg-safe" />
          <span className="seg seg-suspicious" />
          <span className="seg seg-dangerous" />
        </div>
        <div className="score-legend">
          {bands.map((b) => (
            <div key={b.label} className="legend-item">
              <span className={`legend-range legend-${b.label.toLowerCase()}`}>{b.range}</span>
              <strong className={`legend-${b.label.toLowerCase()}`}>{b.label}</strong>
              <span className="muted">{b.text}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}