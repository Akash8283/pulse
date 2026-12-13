/** Wibe Chat engine: the Wibe Chat React SDK's hooks, shaped for our chat screens */
import { useMemo } from 'react';
import { messageUploads, useConversations, useMessages, useTyping, useWibeChat } from '@wibechat/react';
import { useRealtime } from '../context/RealtimeContext';
import { htmlToText, sanitizeHtml } from '../lib/format';
import type { User } from '../lib/api';
import type { ThreadData, UiConversation, UiMessage } from './types';

export function useWibeConversations() {
  const { conversations, totalUnread, loading, error } = useConversations();
  const { currentUser } = useWibeChat();
  const { personByEmail } = useRealtime();
  const items = useMemo<UiConversation[]>(
    () =>
      conversations
        .filter((c) => c.with.length === 1)
        .map((c) => {
          const other = c.with[0];
          return {
            key: other.email,
            person: personByEmail(other.email),
            name: other.full_name,
            preview: htmlToText(c.last_message.content),
            lastMine: c.last_message.sender_email.toLowerCase() === currentUser?.toLowerCase(),
            timestamp: c.last_message.timestamp,
            unread: c.unread_count,
          };
        }),
    [conversations, currentUser, personByEmail],
  );
  return { conversations: items, totalUnread, loading: loading && conversations.length === 0, error: error?.message ?? null };
}

export function useWibeThread(person: User): ThreadData {
  const { currentUser } = useWibeChat();
  const m = useMessages({ with: person.email, pageSize: 40 });
  const { typingUsers, notifyTyping, stopTyping } = useTyping({ with: person.email });

  const messages = useMemo<UiMessage[]>(() => {
    const mineOf = (x: (typeof m.messages)[number]) =>
      !!(x.pending || x.failed || x.sender_email?.toLowerCase() === currentUser?.toLowerCase());
    const lastSent = [...m.messages].reverse().find((x) => mineOf(x) && !x.pending && !x.failed);
    return m.messages.map((x) => {
      const uploads = messageUploads(x.content);
      // A message that is only a file link shows just the file
      const onlyLink = uploads.length > 0 && /^\s*<p>\s*<a[^>]*>[^<]*<\/a>\s*<\/p>\s*$/.test(x.content);
      const mine = mineOf(x);
      return {
        key: x.localId ?? String(x.id),
        id: x.id,
        mine,
        html: onlyLink ? '' : sanitizeHtml(x.content),
        timestamp: x.timestamp,
        attachments: uploads.map((u) => ({ key: u.uri, name: u.name, kind: u.kind, wibeUri: u.uri })),
        pending: x.pending,
        failed: x.failed,
        localId: x.localId,
        // Ask Wibe Chat for the read state of my newest message only (it polls)
        read: mine && x.id === lastSent?.id ? 'ask-wibe' : undefined,
      };
    });
  }, [m.messages, currentUser]);

  return {
    messages,
    loading: m.loading,
    error: m.error?.message ?? null,
    hasMore: m.hasMore,
    loadMore: () => void m.loadMore(),
    send: (text) => m.sendMessage(text),
    sendFile: (file) => m.sendFile(file, file.name),
    retry: (localId) => void m.retry(localId),
    typing: typingUsers.length > 0,
    notifyTyping,
    stopTyping,
    maxFileBytes: 25 * 1024 * 1024,
  };
}
