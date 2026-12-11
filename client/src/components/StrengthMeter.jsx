export default function StrengthMeter({ level, label }) {
  return (
    <div className="strength" role="img" aria-label={`Password strength: ${label}`}>
      <div className="strength-bars">
        {[1, 2, 3, 4].map((n) => (
          <span key={n} className={`bar ${n <= level ? `on level-${level}` : ''}`} />
        ))}
      </div>
      <span className="strength-label">{label}</span>
    </div>
  );
}