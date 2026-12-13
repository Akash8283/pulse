import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, ApiError, SIGNED_OUT_EVENT, TOKEN_KEY, tokenStore, type User } from '../lib/api';

interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => void;
  updateProfile: (changes: Partial<User>) => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokenStore.get()) {
      setLoading(false);
      return;
    }
    // Only a "not signed in" answer signs the user out. A network blip, the server waking
    // up, or leaving the page mid-request keeps the sign-in and tries again.
    let stopped = false;
    let tries = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      stopped = true;
      clearTimeout(timer);
    };
    const load = () =>
      api<{ user: User }>('/me')
        .then((r) => {
          if (stopped) return;
          setUser(r.user);
          setLoading(false);
        })
        .catch((err) => {
          if (stopped) return;
          if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
            tokenStore.set(null);
            setLoading(false);
            return;
          }
          tries += 1;
          timer = setTimeout(load, Math.min(1500 * tries, 8000));
        });
    load();
    window.addEventListener('pagehide', stop);
    return () => {
      stop();
      window.removeEventListener('pagehide', stop);
    };
  }, []);

  useEffect(() => {
    // Tabs on the same address share one sign-in. When another tab signs out or signs
    // in as someone else, reload so this tab never acts as the wrong person.
    const onStorage = (e: StorageEvent) => {
      if (e.key === TOKEN_KEY) window.location.reload();
    };
    const onSignedOut = () => {
      tokenStore.set(null);
      setUser(null);
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener(SIGNED_OUT_EVENT, onSignedOut);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener(SIGNED_OUT_EVENT, onSignedOut);
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } });
    tokenStore.set(r.token);
    setUser(r.user);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const r = await api<{ token: string; user: User }>('/auth/register', { method: 'POST', body: { name, email, password } });
    tokenStore.set(r.token);
    setUser(r.user);
  }, []);

  const logout = useCallback(() => {
    tokenStore.set(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (changes: Partial<User>) => {
    const r = await api<{ user: User }>('/me', { method: 'PUT', body: changes });
    setUser(r.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updateProfile }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth outside AuthProvider');
  return ctx;
}
