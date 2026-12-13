/**
 * Plays a short sound when a message arrives from someone else, on any page.
 * Watches the inbox of whichever chat engine is running: a conversation whose last
 * message is newer than before, and not sent by me, means a new incoming message.
 */
import { useEffect, useRef } from 'react';
import { useChatStatus } from '../context/ChatContext';
import { useWibeConversations } from '../chat/wibeEngine';
import { useLocalConversations } from '../chat/localEngine';
import { playMessageTone } from '../lib/tones';
import type { UiConversation } from '../chat/types';

function useIncomingSound(conversations: UiConversation[], loading: boolean) {
  // Last message time per conversation; null until the first load, so old messages stay quiet
  const seen = useRef<Map<string, number> | null>(null);
  useEffect(() => {
    if (loading) return;
    const first = seen.current === null;
    const map = (seen.current ??= new Map());
    let fresh = false;
    for (const c of conversations) {
      const before = map.get(c.key) ?? 0;
      if (c.timestamp > before) {
        if (!first && !c.lastMine) fresh = true;
        map.set(c.key, c.timestamp);
      }
    }
    if (fresh) playMessageTone();
  }, [conversations, loading]);
}

function WibeSound() {
  const { conversations, loading } = useWibeConversations();
  useIncomingSound(conversations, loading);
  return null;
}

function LocalSound() {
  const { conversations, loading } = useLocalConversations();
  useIncomingSound(conversations, loading);
  return null;
}

export function MessageSound() {
  const { engine } = useChatStatus();
  return engine === 'wibe' ? <WibeSound /> : engine === 'local' ? <LocalSound /> : null;
}
