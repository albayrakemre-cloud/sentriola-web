import { useState } from 'react';
import { analyzeSms } from '../api.js';
import ResultCard from '../components/ResultCard.jsx';
import AiOpinion from '../components/AiOpinion.jsx';

export default function SmsChecker() {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setResult(null);
    try {
      setResult(await analyzeSms(text));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page">
      <h1>SMS Checker</h1>
      <p className="muted">Paste a message to look for scam warning signs.</p>

      <form onSubmit={handleSubmit}>
        <textarea
          rows={6}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Your parcel is waiting. Act now: http://bit.ly/..."
          aria-label="Message to check"
        />
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Checking…' : 'Check'}
        </button>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && <p className="muted">Analysing…</p>}
      {result && <ResultCard result={result} />}
      {result && <AiOpinion key={result.createdAt} type="sms" text={result.input} scanId={result.id} localScore={result.score} />}
    </div>
  );
}