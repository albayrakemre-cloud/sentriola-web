import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ThemeToggle from './ThemeToggle.jsx';

const links = [
  { to: '/', label: 'Home', end: true },
  { to: '/url', label: 'URL Checker' },
  { to: '/sms', label: 'SMS Checker' },
  { to: '/password', label: 'Password' },
  { to: '/history', label: 'History' },
];

export default function Navbar() {
  const { user, logout } = useAuth();

  return (
    <header className="navbar">
      <Link to="/" className="logo">
        Sentriola<span>Web</span>
      </Link>

      <nav className="nav-links">
        {links.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.end}
            className={({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')}
          >
            {l.label}
          </NavLink>
        ))}
      </nav>

      <div className="nav-right">
        <ThemeToggle />
        {user ? (
          <>
            <span className="muted hello">Hi, {user.name}</span>
            <button className="btn btn-ghost" onClick={logout}>
              Log out
            </button>
          </>
        ) : (
          <Link to="/login" className="btn btn-primary">
            Log in
          </Link>
        )}
      </div>
    </header>
  );
}