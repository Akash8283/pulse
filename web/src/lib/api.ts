export const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4100';

export interface User {
  id: string;
  email: string;
  name: string;
  bio: string;
  age: number | null;
  gender: 'woman' | 'man' | 'non-binary' | 'other' | null;
  lookingFor: 'friends' | 'dating' | 'chat' | 'networking' | null;
  city: string;
  interests: string[];
  avatarUrl: string | null;
  lastSeen: string;
  createdAt: string;
  online: boolean;
}

export interface CallHistoryItem {
  id: string;
  type: 'audio' | 'video';
  status: 'completed' | 'missed' | 'rejected' | 'cancelled' | 'busy' | 'unavailable';
  outgoing: boolean;
  startedAt: string;
  duration: number | null;
  other: User;
}

export const TOKEN_KEY = 'pulse.token';
export const SIGNED_OUT_EVENT = 'pulse:signed-out';

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token: string | null) => {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* storage blocked: session-only sign-in */
    }
  },
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`${API_URL}/api${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  }).catch(() => {
    throw new ApiError("Can't reach the server. Check your connection.", 0);
  });
  const data = await res.json().catch(() => ({}));
  // Sign-in gone (signed out in another tab, or expired): send the user to the sign-in page
  if (res.status === 401 && !path.startsWith('/auth/')) window.dispatchEvent(new Event(SIGNED_OUT_EVENT));
  if (!res.ok) throw new ApiError(data.error ?? 'Something went wrong.', res.status);
  return data as T;
}
