import { useState } from 'react';
import { Link } from 'react-router-dom';
import { reviewWithAi } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import RiskBadge from './RiskBadge.jsx';

export default function AiOpinion({ type, text, scanId, localScore }) {
  const { user } = useAuth();
  const [opinion, setOpinion] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  if (!user) {
    return (
      <p className="note muted">
        <Link to="/login" className="inline-link">Log in</Link> to get an AI second opinion.
      </p>
    );
  }

  async function ask() {
    setLoading(true);
    setError('');
    try {
      setOpinion(await reviewWithAi(type, text, scanId, localScore));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card ai-opinion">
      <h3>AI second opinion</h3>

      {!opinion && (
        <>
          <p className="muted">
            Ask Google Gemini to review this {type === 'url' ? 'link' : 'message'}. The text is sent
            to Google for analysis.
          </p>
          <button className="btn btn-primary" onClick={ask} disabled={loading}>
            {loading ? 'Asking the AI…' : 'Ask the AI'}
          </button>
        </>
      )}

      {error && <p className="error">{error}</p>}

      {opinion && (
        <>
          <div className="ai-top">
            <RiskBadge label={opinion.verdict} />
            {opinion.riskScore !== null && <span className="muted">AI risk score: {opinion.riskScore} / 100</span>}
          </div>
          <p>{opinion.explanation}</p>
          {opinion.redFlags.length > 0 && (
            <ul className="reasons">
              {opinion.redFlags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          )}
          {opinion.overall && (
            <p className="overall">
              Overall risk (highest of rules {localScore} and AI {opinion.aiScore}):{' '}
              <strong>{opinion.overall.score} / 100</strong> <RiskBadge label={opinion.overall.label} />
            </p>
          )}
          <p className="note muted">The AI can make mistakes. History shows the higher of the two scores.</p>
        </>
      )}
    </section>
  );
}