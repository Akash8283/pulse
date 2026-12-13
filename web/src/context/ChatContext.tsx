/**
 * Picks the chat engine the server says to use:
 * - "wibe": the server hands over the user's own Wibe Chat login (never our API key) and
 *   the Wibe Chat SDK talks to Wibe directly: messages, history, typing, read receipts
 *   and live updates over Server-Sent Events.
 * - "local": the backup chat (our own server + Socket.IO), while Wibe Chat is unavailable.
 */
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { WibeChatProvider } from '@wibechat/react';
import { api } from '../lib/api';

type LoginResponse = { engine: 'wibe'; email: string; api_key: string } | { engine: 'local' };
export type ChatEngine = 'wibe' | 'local';

interface ChatStatus {
  engine: ChatEngine | null;
  ready: boolean;
  error: string | null;
  retry: () => void;
}

const ChatStatusContext = createContext<ChatStatus>({ engine: null, ready: false, error: null, retry: () => {} });

export function ChatProvider({ children }: { children: ReactNode }) {
  const [login, setLogin] = useState<LoginResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    api<LoginResponse>('/chat/login')
      .then((l) => !cancelled && (setLogin(l), setError(null)))
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        timer = setTimeout(() => setAttempt((a) => a + 1), 15000);
      });
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [attempt]);

  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  const engine = login?.engine ?? null;
  const status = { engine, ready: engine !== null, error, retry };

  return (
    <ChatStatusContext.Provider value={status}>
      {login?.engine === 'wibe' ? (
        <WibeChatProvider userLogin={{ email: login.email, api_key: login.api_key }} colorScheme="dark" keepOnline>
          {children}
        </WibeChatProvider>
      ) : (
        children
      )}
    </ChatStatusContext.Provider>
  );
}

export const useChatStatus = () => useContext(ChatStatusContext);
