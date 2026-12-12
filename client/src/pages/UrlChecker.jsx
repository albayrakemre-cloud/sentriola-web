import { useState } from 'react';
import { analyzeUrl } from '../api.js';
import ResultCard from '../components/ResultCard.jsx';
import AiOpinion from '../components/AiOpinion.jsx';

export default function UrlChecker() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await analyzeUrl(url));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>URL Checker</h1>
      <p className="muted">Paste a link to see its risk score.</p>

      <form className="row" onSubmit={handleSubmit}>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://example.com/login"
          aria-label="Link to check"
        />
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Checking…' : 'Check'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Analysing…</p>}
      {result && <ResultCard result={result} />}
      {result && <AiOpinion key={result.createdAt} type="url" text={result.input} scanId={result.id} localScore={result.score} />}

      <p className="note muted">
        A "Safe" result means no warning signs were found by the rules. It is not a guarantee.
      </p>
    </div>
  );
}