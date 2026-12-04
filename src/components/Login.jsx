import { useState } from 'react';
import { api, siteName } from '../api/index.js';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api.signIn(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="login">
      <div className="login-card">
        <div className="login-mark" aria-hidden="true"><span /><span /><span /></div>
        <h1>{siteName}</h1>
        <p className="muted">Members only. The shelves open after you sign in.</p>
        {api.mode === 'demo' ? (
          <div className="demo-pick">
            <p className="small">Demo mode: pick who you are.</p>
            <div className="demo-grid">
              {api.demoProfiles().map((p) => (
                <button key={p.id} className="btn ghost" onClick={() => api.signIn(p.id)}>
                  <span className="dot" style={{ background: p.color }} /> {p.display_name}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label>
              Email
              <input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </label>
            <label>
              Password
              <input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error && <div className="form-error">{error}</div>}
            <button className="btn primary wide" disabled={busy}>{busy ? 'Opening…' : 'Enter the library'}</button>
            <p className="small muted">This device will stay signed in until you sign out.</p>
          </form>
        )}
      </div>
    </div>
  );
}
