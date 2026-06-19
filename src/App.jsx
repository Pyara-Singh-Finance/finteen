import React, { useEffect, useState } from 'react';
import FinTeen from './FinTeen';

function LoginSignup({ onAuth }) {
  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedName = username.trim();
    const trimmedPass = password.trim();
    if (!trimmedName || !trimmedPass) {
      setMessage('Enter both username and password.');
      return;
    }

    const userKey = `finteen-user-${trimmedName}`;
    const stored = localStorage.getItem(userKey);

    if (mode === 'login') {
      if (!stored) {
        setMessage('No account found. Please sign up.');
        return;
      }
      const parsed = JSON.parse(stored);
      if (parsed.password !== trimmedPass) {
        setMessage('Incorrect password.');
        return;
      }
      onAuth(trimmedName);
    } else {
      if (stored) {
        setMessage('That username is already taken.');
        return;
      }
      localStorage.setItem(userKey, JSON.stringify({ password: trimmedPass, sessions: [] }));
      onAuth(trimmedName);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: '#040404', display: 'grid', placeItems: 'center', padding: '24px' }}>
      <div style={{ width: '100%', maxWidth: '420px', background: '#0B0B0E', borderRadius: '24px', padding: '32px', border: '1px solid rgba(255,255,255,0.08)', boxShadow: '0 24px 80px rgba(0,0,0,0.65)' }}>
        <div style={{ marginBottom: '24px' }}>
          <div style={{ fontSize: '28px', fontWeight: 800, color: '#FFFFFF', marginBottom: '10px' }}>FinTeen</div>
          <div style={{ color: '#9CA3AF', fontSize: '14px' }}>
            {mode === 'login' ? 'Sign in to resume your saved decision chats.' : 'Create an account to keep your chat history.'}
          </div>
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '18px' }}>
          <div style={{ display: 'grid', gap: '8px' }}>
            <label style={{ color: '#E2E8F0', fontSize: '13px' }}>Username</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              style={{ width: '100%', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: '#111827', color: '#F8FAFC', outline: 'none' }}
            />
          </div>
          <div style={{ display: 'grid', gap: '8px' }}>
            <label style={{ color: '#E2E8F0', fontSize: '13px' }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: '100%', padding: '14px 16px', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.12)', background: '#111827', color: '#F8FAFC', outline: 'none' }}
            />
          </div>
          {message && <div style={{ color: '#FCA5A5', fontSize: '14px' }}>{message}</div>}
          <button type="submit" style={{ border: 'none', borderRadius: '14px', padding: '14px 16px', fontWeight: 700, cursor: 'pointer', background: '#FFFFFF', color: '#111827' }}>
            {mode === 'login' ? 'Login' : 'Sign up'}
          </button>
        </form>
        <div style={{ marginTop: '22px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#9CA3AF', fontSize: '13px' }}>
          <span>{mode === 'login' ? 'New here?' : 'Already have an account?'}</span>
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'signup' : 'login');
              setMessage('');
            }}
            style={{ background: 'transparent', border: 'none', color: '#FFFFFF', cursor: 'pointer', fontWeight: 700 }}
          >
            {mode === 'login' ? 'Sign up' : 'Login'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem('finteen-current-user');
    if (storedUser) setUser(storedUser);
  }, []);

  const handleAuth = (username) => {
    localStorage.setItem('finteen-current-user', username);
    setUser(username);
  };

  const handleLogout = () => {
    localStorage.removeItem('finteen-current-user');
    setUser(null);
  };

  return user ? <FinTeen username={user} onLogout={handleLogout} /> : <LoginSignup onAuth={handleAuth} />;
}
