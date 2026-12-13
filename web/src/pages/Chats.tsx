import { Link, useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { useChatStatus } from '../context/ChatContext';
import { useRealtime } from '../context/RealtimeContext';
import { ChatUnavailable, PageHeader } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { shortTime } from '../lib/format';
import { useWibeConversations } from '../chat/wibeEngine';
import { useLocalConversations } from '../chat/localEngine';
import type { UiConversation } from '../chat/types';
import { ChatThread } from './ChatThread';

function ConversationListView({ conversations, loading, error }: { conversations: UiConversation[]; loading: boolean; error: string | null }) {
  const { people } = useRealtime();
  const { id: activeId } = useParams();

  if (loading) {
    return (
      <div className="space-y-2 px-5 md:px-6">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-ink-900" />
        ))}
      </div>
    );
  }
  if (error) return <p className="px-5 text-sm text-red-300">{error}</p>;
  if (conversations.length === 0) {
    return (
      <div className="px-5 py-14 text-center">
        <p className="font-display text-3xl">No conversations yet</p>
        <p className="mt-2 text-sm text-ink-400">Say hi to someone {people.some((p) => p.online) ? 'who is online ' : ''}from Discover.</p>
        <Link to="/" className="btn-primary mt-6">Find people</Link>
      </div>
    );
  }

  return (
    <ul className="space-y-0.5 px-3 pb-6 md:px-4">
      {conversations.map((c) => {
        const active = !!c.person && c.person.id === activeId;
        return (
          <li key={c.key}>
            <Link
              to={c.person ? `/chat/${c.person.id}` : '#'}
              className={`flex items-center gap-3.5 rounded-xl px-2.5 py-3 transition ${active ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}
            >
              <Avatar user={c.person ?? { name: c.name, avatarUrl: null }} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className={`truncate text-[15px] ${c.unread ? 'font-semibold' : 'font-medium'}`}>{c.person?.name ?? c.name}</span>
                  <span className={`shrink-0 text-[11px] tabular-nums ${c.unread ? 'text-brand-400' : 'text-ink-600'}`}>{shortTime(c.timestamp)}</span>
                </div>
                <div className="mt-0.5 flex items-center justify-between gap-2">
                  <span className={`truncate text-sm ${c.unread ? 'text-white' : 'text-ink-400'}`}>
                    {c.lastMine && 'You: '}
                    {c.preview}
                  </span>
                  {c.unread > 0 && (
                    <span className="min-w-[20px] shrink-0 rounded-full bg-brand-500 px-1.5 text-center text-[11px] font-semibold leading-5 text-ink-950">{c.unread}</span>
                  )}
                </div>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function WibeConversations() {
  return <ConversationListView {...useWibeConversations()} />;
}

function LocalConversations() {
  return <ConversationListView {...useLocalConversations()} />;
}

function ConversationColumn({ className = '' }: { className?: string }) {
  const { engine } = useChatStatus();
  return (
    <section className={`no-scrollbar overflow-y-auto ${className}`}>
      <PageHeader title="Chats" />
      {engine === 'wibe' ? <WibeConversations /> : engine === 'local' ? <LocalConversations /> : <ChatUnavailable />}
    </section>
  );
}

/** /chats: the list. On tablets and PCs a placeholder sits beside it until a chat is opened. */
export function Chats() {
  return (
    <div className="flex h-full">
      <ConversationColumn className="w-full md:w-[340px] md:shrink-0 md:border-r md:border-white/[0.06] lg:w-[380px]" />
      <div className="hidden flex-1 flex-col items-center justify-center px-8 text-center md:flex">
        <span className="flex h-14 w-14 items-center justify-center rounded-full border border-ink-700 text-ink-400">
          <MessageCircle className="h-6 w-6" strokeWidth={1.5} />
        </span>
        <p className="mt-5 font-display text-3xl">Pick a conversation</p>
        <p className="mt-2 max-w-[32ch] text-sm text-ink-400">Choose someone on the left, or find new people in Discover.</p>
      </div>
    </div>
  );
}

/** /chat/:id: phones show only the chat; tablets and PCs keep the list on the left. */
export function ChatSplit() {
  return (
    <div className="flex h-full">
      <ConversationColumn className="hidden md:block md:w-[340px] md:shrink-0 md:border-r md:border-white/[0.06] lg:w-[380px]" />
      <ChatThread />
    </div>
  );
}
