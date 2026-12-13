/**
 * Backup chat engine: our own server stores the messages and Socket.IO delivers them
 * live. Used automatically while Wibe Chat's chat service is unavailable.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, type User } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useRealtime } from '../context/RealtimeContext';
import { escapeHtml, kindOf, type ThreadData, type UiConversation, type UiMessage } from './types';

interface LocalMessage {
  id: number;
  senderId: string;
  receiverId: string;
  content: string;
  attachment: { url: string; name: string; type: string } | null;
  createdAt: string;
  readAt: string | null;
}

/** A message on screen before the server has confirmed it */
interface Pending {
  localId: string;
  content: string;
  attachment: LocalMessage['attachment'];
  createdAt: string;
  failed?: boolean;
}

const MAX_FILE = 3 * 1024 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.readAsDataURL(file);
  });
}

export function useLocalConversations() {
  const { socket, person } = useRealtime();
  const [rows, setRows] = useState<{ partnerId: string; last: LocalMessage; unread: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { user } = useAuth();

  const load = useCallback(() => {
    api<{ conversations: typeof rows }>('/local-chat/conversations')
      .then((r) => (setRows(r.conversations), setError(null)))
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    if (!socket) return;
    let t: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(t);
      t = setTimeout(load, 250);
    };
    socket.on('chat:message', refresh);
    socket.on('chat:read', refresh);
    socket.on('connect', refresh);
    return () => {
      clearTimeout(t);
      socket.off('chat:message', refresh);
      socket.off('chat:read', refresh);
      socket.off('connect', refresh);
    };
  }, [socket, load]);

  const conversations = useMemo<UiConversation[]>(
    () =>
      rows.map((r) => {
        const p = person(r.partnerId);
        return {
          key: r.partnerId,
          person: p,
          name: p?.name ?? 'Someone',
          preview: r.last.content || (r.last.attachment ? `📎 ${r.last.attachment.name}` : ''),
          lastMine: r.last.senderId === user?.id,
          timestamp: new Date(r.last.createdAt).getTime() / 1000,
          unread: r.unread,
        };
      }),
    [rows, person, user?.id],
  );
  const totalUnread = rows.reduce((n, r) => n + r.unread, 0);
  return { conversations, totalUnread, loading, error };
}

export function useLocalThread(peer: User): ThreadData {
  const { socket } = useRealtime();
  const { user } = useAuth();
  const me = user!.id;
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  const [pending, setPending] = useState<Pending[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [typing, setTyping] = useState(false);
  const loadingMore = useRef(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastTypingSent = useRef(0);

  const markRead = useCallback(() => {
    if (document.visibilityState === 'visible') api('/local-chat/read', { method: 'POST', body: { with: peer.id } }).catch(() => {});
  }, [peer.id]);

  const addMessages = useCallback((incoming: LocalMessage[]) => {
    setMessages((prev) => {
      const ids = new Set(prev.map((m) => m.id));
      const fresh = incoming.filter((m) => !ids.has(m.id));
      return fresh.length ? [...prev, ...fresh].sort((a, b) => a.id - b.id) : prev;
    });
  }, []);

  // First page of history
  useEffect(() => {
    setLoading(true);
    api<{ messages: LocalMessage[]; hasMore: boolean }>(`/local-chat/messages?with=${encodeURIComponent(peer.id)}&limit=40`)
      .then((r) => {
        setMessages(r.messages);
        setHasMore(r.hasMore);
        markRead();
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [peer.id, markRead]);

  // Live updates
  useEffect(() => {
    if (!socket) return;
    const isThisChat = (m: LocalMessage) =>
      (m.senderId === peer.id && m.receiverId === me) || (m.senderId === me && m.receiverId === peer.id);
    const onMessage = (m: LocalMessage) => {
      if (!isThisChat(m)) return;
      addMessages([m]);
      if (m.senderId === peer.id) {
        setTyping(false);
        markRead();
      }
    };
    const onRead = ({ ids, readAt }: { ids: number[]; readAt: string }) => {
      const set = new Set(ids);
      setMessages((prev) => prev.map((m) => (set.has(m.id) ? { ...m, readAt } : m)));
    };
    const onTyping = ({ from, typing: on }: { from: string; typing: boolean }) => {
      if (from !== peer.id) return;
      setTyping(on);
      clearTimeout(typingTimer.current);
      if (on) typingTimer.current = setTimeout(() => setTyping(false), 5000);
    };
    // Coming back to the tab, or reconnecting: catch up and mark read
    const onVisible = () => {
      if (document.visibilityState === 'visible') markRead();
    };
    const onReconnect = () =>
      api<{ messages: LocalMessage[] }>(`/local-chat/messages?with=${encodeURIComponent(peer.id)}&limit=40`)
        .then((r) => addMessages(r.messages))
        .catch(() => {});
    socket.on('chat:message', onMessage);
    socket.on('chat:read', onRead);
    socket.on('chat:typing', onTyping);
    socket.on('connect', onReconnect);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      socket.off('chat:message', onMessage);
      socket.off('chat:read', onRead);
      socket.off('chat:typing', onTyping);
      socket.off('connect', onReconnect);
      document.removeEventListener('visibilitychange', onVisible);
      clearTimeout(typingTimer.current);
    };
  }, [socket, peer.id, me, addMessages, markRead]);

  const post = useCallback(
    async (p: Pending) => {
      try {
        const r = await api<{ message: LocalMessage }>('/local-chat/messages', {
          method: 'POST',
          body: { to: peer.id, content: p.content, attachment: p.attachment ?? undefined },
        });
        addMessages([r.message]);
        setPending((prev) => prev.filter((x) => x.localId !== p.localId));
      } catch (e) {
        setPending((prev) => prev.map((x) => (x.localId === p.localId ? { ...x, failed: true } : x)));
        throw e;
      }
    },
    [peer.id, addMessages],
  );

  const queue = useCallback(
    (content: string, attachment: Pending['attachment']) => {
      const p: Pending = { localId: crypto.randomUUID(), content, attachment, createdAt: new Date().toISOString() };
      setPending((prev) => [...prev, p]);
      return post(p);
    },
    [post],
  );

  const stopTyping = useCallback(() => {
    if (lastTypingSent.current) socket?.emit('chat:typing', { to: peer.id, typing: false });
    lastTypingSent.current = 0;
  }, [socket, peer.id]);

  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const notifyTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSent.current > 2500) {
      socket?.emit('chat:typing', { to: peer.id, typing: true });
      lastTypingSent.current = now;
    }
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(stopTyping, 3000);
  }, [socket, peer.id, stopTyping]);

  const ui = useMemo<UiMessage[]>(() => {
    const toUi = (m: LocalMessage): UiMessage => ({
      key: String(m.id),
      id: m.id,
      mine: m.senderId === me,
      html: m.content ? escapeHtml(m.content) : '',
      timestamp: new Date(m.createdAt).getTime() / 1000,
      attachments: m.attachment
        ? [{ key: `a${m.id}`, name: m.attachment.name, kind: kindOf(m.attachment.type, m.attachment.name), url: m.attachment.url }]
        : [],
      read: m.senderId === me ? !!m.readAt : undefined,
    });
    const shown = messages.map(toUi);
    const waiting = pending.map<UiMessage>((p) => ({
      key: p.localId,
      id: -1,
      mine: true,
      html: p.content ? escapeHtml(p.content) : '',
      timestamp: new Date(p.createdAt).getTime() / 1000,
      attachments: p.attachment
        ? [{ key: p.localId, name: p.attachment.name, kind: kindOf(p.attachment.type, p.attachment.name), url: p.attachment.url }]
        : [],
      pending: !p.failed,
      failed: p.failed,
      localId: p.localId,
    }));
    return [...shown, ...waiting];
  }, [messages, pending, me]);

  return {
    messages: ui,
    loading,
    error,
    hasMore,
    maxFileBytes: MAX_FILE,
    typing,
    notifyTyping,
    stopTyping,
    loadMore: () => {
      if (loadingMore.current || !messages.length) return;
      loadingMore.current = true;
      api<{ messages: LocalMessage[]; hasMore: boolean }>(
        `/local-chat/messages?with=${encodeURIComponent(peer.id)}&before=${messages[0].id}&limit=40`,
      )
        .then((r) => {
          addMessages(r.messages);
          setHasMore(r.hasMore);
        })
        .finally(() => (loadingMore.current = false));
    },
    send: (text) => queue(text, null),
    sendFile: async (file) => {
      if (file.size > MAX_FILE) throw new Error('Files up to 3 MB, please.');
      const url = await readAsDataUrl(file);
      await queue('', { url, name: file.name, type: file.type });
    },
    retry: (localId) => {
      const p = pending.find((x) => x.localId === localId);
      if (!p) return;
      setPending((prev) => prev.map((x) => (x.localId === localId ? { ...x, failed: false } : x)));
      post(p).catch(() => {});
    },
  };
}
