import RiskBadge from './RiskBadge.jsx';

export default function ResultCard({ result }) {
  return (
    <section className={`card result result-${result.label.toLowerCase()}`} aria-live="polite">
      <div className="result-top">
        <div className="score">
          <span className="score-number">{result.score}</span>
          <span className="score-max">/ 100</span>
        </div>
        <RiskBadge label={result.label} />
      </div>

      <h3>Why this result?</h3>
      <ul className="reasons">
        {result.reasons.map((reason, i) => (
          <li key={i}>{reason}</li>
        ))}
      </ul>

      {result.links && result.links.length > 0 && (
        <>
          <h3>Links found in the message</h3>
          <ul className="links">
            {result.links.map((link) => (
              <li key={link.url} className="link-row">
                <code className="link-url">{link.url}</code>
                <span className="link-score">{link.score}</span>
                <RiskBadge label={link.label} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}