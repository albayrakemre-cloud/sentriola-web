export default function RiskBadge({ label }) {
  return <span className={`badge badge-${label.toLowerCase()}`}>{label}</span>;
}