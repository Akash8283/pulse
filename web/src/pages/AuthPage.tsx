import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[1.1fr_1fr]">
      {/* PC only: a large, quiet editorial panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-white/[0.06] bg-ink-900 p-14 lg:flex">
        <div className="flex items-center gap-3">
          <img src="/pulse.svg" alt="" className="h-10 w-10 rounded-xl" />
          <span className="text-lg font-medium tracking-tight">Pulse</span>
        </div>
        <div>
          <p className="font-display text-[clamp(56px,6vw,92px)] leading-[0.92] tracking-[-0.02em]">
            Talk first.
            <br />
            <em className="text-brand-400">Then</em> call.
          </p>
          <p className="mt-6 max-w-[40ch] text-[17px] leading-relaxed text-ink-400">
            Meet people who are online right now. Chat in real time, and when it feels right, switch to a voice or video call.
          </p>
        </div>
        <div className="flex gap-10 text-sm text-ink-400">
          <div><div className="font-display text-3xl text-white">1:1</div>private chats</div>
          <div><div className="font-display text-3xl text-white">HD</div>voice &amp; video</div>
          <div><div className="font-display text-3xl text-white">Live</div>online status</div>
        </div>
      </aside>
    <div className="relative mx-auto flex min-h-[100dvh] max-w-[400px] flex-col px-6 py-10 lg:max-w-[440px] lg:justify-center">
      <ThemeToggle className="icon-btn absolute right-4 top-8 lg:right-0" />
      <div className="flex items-center gap-2.5 lg:hidden">
        <img src="/pulse.svg" alt="" className="h-8 w-8 rounded-lg" />
        <span className="text-[15px] font-medium tracking-tight">Pulse</span>
      </div>

      <div className="flex flex-1 flex-col justify-center py-12 lg:flex-none lg:py-0">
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
            <div className="relative">
            <input
              id="password"
              className="input pr-12"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isRegister ? 'At least 6 characters' : '••••••••'}
              required
              minLength={isRegister ? 6 : undefined}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              title={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-ink-400 transition hover:text-white"
            >
              {showPassword ? <EyeOff className="h-[18px] w-[18px]" strokeWidth={1.6} /> : <Eye className="h-[18px] w-[18px]" strokeWidth={1.6} />}
            </button>
            </div>
          </div>
          {error && <p className="rounded-xl border border-stop/30 bg-stop/10 px-4 py-3 text-sm text-stop-soft">{error}</p>}
          <button className="btn-primary !mt-6 w-full" disabled={busy}>
            {busy ? 'One moment…' : isRegister ? 'Create account' : 'Sign in'}
          </button>
        </form>
      </div>

      <p className="text-center text-sm text-ink-400 lg:mt-10">
        {isRegister ? 'Already a member? ' : 'New to Pulse? '}
        <Link to={isRegister ? '/login' : '/register'} className="text-white underline decoration-ink-600 underline-offset-4 transition hover:decoration-white">
          {isRegister ? 'Sign in' : 'Create an account'}
        </Link>
      </p>
    </div>
    </div>
  );
}
