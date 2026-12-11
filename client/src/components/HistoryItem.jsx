import RiskBadge from './RiskBadge.jsx';

function shorten(text, max = 70) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

export default function HistoryItem({ item, onDelete }) {
  const date = new Date(item.createdAt).toLocaleString();

  return (
    <li className="card history-item">
      <span className={`type-tag type-${item.type}`}>{item.type.toUpperCase()}</span>
      <div className="history-main">
        <p className="history-text" title={item.input}>
          {shorten(item.input)}
        </p>
        <small className="muted">
          {date}
          {item.aiScore != null && ` · rules ${item.localScore}, AI ${item.aiScore}`}
        </small>
      </div>
      <span className="history-score">{item.score}</span>
      <RiskBadge label={item.label} />
      <button className="btn btn-danger" onClick={() => onDelete(item.id)}>
        Delete
      </button>
    </li>
  );
}