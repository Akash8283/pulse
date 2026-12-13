/**
 * The app's own live connection (Socket.IO): who is online right now, the people list,
 * and the socket that call signalling uses.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { io, type Socket } from 'socket.io-client';
import { API_URL, api, tokenStore, type User } from '../lib/api';

interface RealtimeValue {
  socket: Socket | null;
  connected: boolean;
  people: User[];
  peopleLoading: boolean;
  /** A person by id, with live online status */
  person: (id: string) => User | undefined;
  /** A person by email (chat messages carry emails) */
  personByEmail: (email: string) => User | undefined;
  refreshPeople: () => Promise<void>;
}

const RealtimeContext = createContext<RealtimeValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [people, setPeople] = useState<User[]>([]);
  const [peopleLoading, setPeopleLoading] = useState(true);
  const [online, setOnline] = useState<Set<string>>(new Set());
  const [lastSeen, setLastSeen] = useState<Record<string, string>>({});

  const refreshPeople = useCallback(async () => {
    try {
      const r = await api<{ users: User[] }>('/users');
      setPeople(r.users);
    } finally {
      setPeopleLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshPeople();
    const s = io(API_URL, { auth: { token: tokenStore.get() }, transports: ['websocket', 'polling'] });
    s.on('connect', () => setConnected(true));
    s.on('disconnect', () => setConnected(false));
    s.on('presence:list', ({ online }: { online: string[] }) => setOnline(new Set(online)));
    s.on('presence', ({ userId, online: isOn, lastSeen: seen }: { userId: string; online: boolean; lastSeen?: string }) => {
      setOnline((prev) => {
        const next = new Set(prev);
        if (isOn) next.add(userId);
        else next.delete(userId);
        return next;
      });
      if (seen) setLastSeen((prev) => ({ ...prev, [userId]: seen }));
      // Someone new signed up and came online: refresh the list
      setPeople((prev) => {
        if (isOn && !prev.some((p) => p.id === userId)) refreshPeople();
        return prev;
      });
    });
    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [refreshPeople]);

  const livePeople = useMemo(
    () =>
      people
        .map((p) => ({ ...p, online: online.has(p.id), lastSeen: lastSeen[p.id] ?? p.lastSeen }))
        .sort((a, b) => Number(b.online) - Number(a.online)),
    [people, online, lastSeen],
  );

  const value = useMemo<RealtimeValue>(
    () => ({
      socket,
      connected,
      people: livePeople,
      peopleLoading,
      person: (id) => livePeople.find((p) => p.id === id),
      personByEmail: (email) => livePeople.find((p) => p.email.toLowerCase() === email.toLowerCase()),
      refreshPeople,
    }),
    [socket, connected, livePeople, peopleLoading, refreshPeople],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) throw new Error('useRealtime outside RealtimeProvider');
  return ctx;
}
