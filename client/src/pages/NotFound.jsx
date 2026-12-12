import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="page narrow center">
      <h1>404</h1>
      <p className="muted">Oops, we could not find that page.</p>
      <Link to="/" className="btn btn-primary">
        Back to Home
      </Link>
    </div>
  );
}