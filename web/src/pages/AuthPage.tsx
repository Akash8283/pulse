import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, Video } from 'lucide-react';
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
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-10 text-center">
        <img src="/pulse.svg" alt="" className="mx-auto h-16 w-16 rounded-2xl shadow-glow" />
        <h1 className="mt-5 text-4xl font-extrabold tracking-tight">
          Find your <span className="bg-gradient-to-r from-brand-400 to-grape-400 bg-clip-text text-transparent">pulse</span>
        </h1>
        <p className="mt-2 text-sm text-ink-300">Meet new people. Chat, then hear their voice or see their smile.</p>
        <div className="mt-5 flex justify-center gap-5 text-xs text-ink-400">
          <span className="flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-brand-400" /> Live chat</span>
          <span className="flex items-center gap-1.5"><Video className="h-4 w-4 text-grape-400" /> HD calls</span>
          <span className="flex items-center gap-1.5"><Heart className="h-4 w-4 text-brand-400" /> Real people</span>
        </div>
      </div>

      <form onSubmit={submit} className="card space-y-4 p-6">
        <h2 className="text-lg font-bold">{isRegister ? 'Create your account' : 'Welcome back'}</h2>
        {isRegister && (
          <div>
            <label className="label" htmlFor="name">Your name</label>
            <input id="name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Asha" required minLength={2} autoComplete="name" />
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
            placeholder={isRegister ? 'At least 6 characters' : 'Your password'}
            required
            minLength={isRegister ? 6 : undefined}
            autoComplete={isRegister ? 'new-password' : 'current-password'}
          />
        </div>
        {error && <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>
          {busy ? 'Please wait…' : isRegister ? 'Create account' : 'Sign in'}
        </button>
        <p className="text-center text-sm text-ink-400">
          {isRegister ? 'Already have an account? ' : 'New to Pulse? '}
          <Link to={isRegister ? '/login' : '/register'} className="font-semibold text-brand-400 hover:underline">
            {isRegister ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </form>
    </div>
  );
}
