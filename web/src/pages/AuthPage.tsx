import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isRegister = mode === 'register';

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (isRegister) {
        await register(name, email, password);
        navigate('/setup');
      } else {
        await login(email, password);
        navigate('/');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-[400px] flex-col px-6 py-10">
      <div className="flex items-center gap-2.5">
        <img src="/pulse.svg" alt="" className="h-8 w-8 rounded-lg" />
        <span className="text-[15px] font-medium tracking-tight">Pulse</span>
      </div>

      <div className="flex flex-1 flex-col justify-center py-12">
        <h1 className="font-display text-[52px] leading-[0.95] tracking-[-0.02em]">
          {isRegister ? (
            <>
              Meet someone
              <br />
              <em className="text-brand-400">worth</em> calling.
            </>
          ) : (
            <>
              Welcome
              <br />
              <em className="text-brand-400">back.</em>
            </>
          )}
        </h1>
        <p className="mt-4 max-w-[30ch] text-[15px] leading-relaxed text-ink-400">
          {isRegister
            ? 'Start with a conversation. When it feels right, hear their voice or see their face.'
            : 'Sign in to pick up your conversations where you left them.'}
        </p>

        <form onSubmit={submit} className="mt-10 space-y-4">
          {isRegister && (
            <div>
              <label className="label" htmlFor="name">Name</label>
              <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your first name" required minLength={2} autoComplete="name" />
            </div>
          )}
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input
              id="password"
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'At least 6 characters' : '••••••••'}
              required
              minLength={isRegister ? 6 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
          </div>
          {error && <p className="rounded-xl border border-stop/30 bg-stop/10 px-4 py-3 text-sm text-[#e8a49d]">{error}</p>}
          <button className="btn-primary !mt-6 w-full" disabled={busy}>
            {busy ? 'One moment…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>

      <p className="text-center text-sm text-ink-400">
        {isRegister ? 'Already a member? ' : 'New to Pulse? '}
        <Link to={isRegister ? '/login' : '/register'} className="text-white underline decoration-ink-600 underline-offset-4 transition hover:decoration-white">
          {isRegister ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
  );
}
