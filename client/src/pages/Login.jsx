import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { loginUser, registerUser } from '../api.js';

export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' veya 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';
  const isRegister = mode === 'register';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password) {
      setError('Please enter a username and a password.');
      return;
    }
    setLoading(true);
    try {
      const action = isRegister ? registerUser : loginUser;
      const data = await action(username.trim(), password);
      login(data.username, data.token);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function switchMode() {
    setMode(isRegister ? 'login' : 'register');
    setError('');
  }

  return (
    <div className="page narrow">
      <h1>{isRegister ? 'Create account' : 'Log in'}</h1>
      <p className="muted">
        {isRegister
          ? 'Choose a username and a password (at least 6 characters).'
          : 'Log in to see your scan history.'}
      </p>

      <form onSubmit={handleSubmit} className="card">
        <label htmlFor="username">Username</label>
        <input
          id="username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          autoFocus
        />

        <label htmlFor="password" className="field-gap">Password</label>
        <input
          id="password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? 'Please wait…' : isRegister ? 'Register' : 'Log in'}
        </button>
      </form>

      <p className="note muted">
        {isRegister ? 'Already have an account? ' : 'No account yet? '}
        <button type="button" className="link-button" onClick={switchMode}>
          {isRegister ? 'Log in' : 'Register'}
        </button>
      </p>
    </div>
  );
}