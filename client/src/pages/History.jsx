import { useEffect, useState } from 'react';
import { deleteHistoryItem, getHistory } from '../api.js';
import HistoryItem from '../components/HistoryItem.jsx';
import { useAuth } from '../context/AuthContext.jsx';

export default function History() {
  const { logout } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    getHistory()
      .then((data) => !cancelled && setItems(data))
      .catch((err) => {
        if (cancelled) return;
        if (err.status === 401) logout();
        else setError(err.message);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(id) {
    setError('');
    try {
      await deleteHistoryItem(id);
      setItems((list) => list.filter((item) => item.id !== id));
    } catch (err) {
      if (err.status === 401) logout();
      else setError(err.message);
    }
  }

  return (
    <div className="page">
      <h1>Scan History</h1>
      {loading && <p className="muted">Loading…</p>}
      {error && <p className="error">{error}</p>}
      {!loading && !error && items.length === 0 && (
        <p className="muted">No scans yet. Check a link or a message and it will appear here.</p>
      )}
      <ul className="history-list">
        {items.map((item) => (
          <HistoryItem key={item.id} item={item} onDelete={handleDelete} />
        ))}
      </ul>
    </div>
  );
}