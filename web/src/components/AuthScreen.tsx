import { useState } from 'react';
import { api, setAuthToken, User } from '../api';

type Props = { onAuthed: (token: string, user: User) => void };

export default function AuthScreen({ onAuthed }: Props) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = mode === 'login' ? await api.login(email, password) : await api.signup(email, password);
      setAuthToken(result.token);
      onAuthed(result.token, result.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await api.guest();
      setAuthToken(result.token);
      onAuthed(result.token, result.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth-card">
        <h1 className="auth-title">Workspace</h1>
        <p className="auth-sub">Pages, blocks, tasks, a focus timer and a calendar. Your pages stay yours.</p>
        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => setMode('login')} type="button">
            Log in
          </button>
          <button className={mode === 'signup' ? 'active' : ''} onClick={() => setMode('signup')} type="button">
            Sign up
          </button>
        </div>
        <form onSubmit={submit} className="auth-form">
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              required
              placeholder="you@example.com"
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'signup' ? 8 : undefined}
              placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'}
            />
          </label>
          {error && <p className="auth-error">{error}</p>}
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'One moment' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
        <button className="auth-guest" onClick={guest} type="button" disabled={busy}>
          Try it without an account
        </button>
        <p className="auth-note">
          A guest account gets its own workspace straight away. Nothing is shared with anyone else.
        </p>
      </div>
    </div>
  );
}
