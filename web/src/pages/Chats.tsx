import { Link } from 'react-router-dom';
import { useChatStatus } from '../context/ChatContext';
import { useRealtime } from '../context/RealtimeContext';
import { ChatUnavailable, PageHeader } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { shortTime } from '../lib/format';
import { useWibeConversations } from '../chat/wibeEngine';
import { useLocalConversations } from '../chat/localEngine';
import type { UiConversation } from '../chat/types';

function ConversationListView({ conversations, loading, error }: { conversations: UiConversation[]; loading: boolean; error: string | null }) {
  const { people } = useRealtime();

  if (loading) {
    return (
      <div className="space-y-2 px-5">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-ink-900" />
        ))}
      </div>
    );
  }
  if (error) return <p className="px-5 text-sm text-red-300">{error}</p>;
  if (conversations.length === 0) {
    return (
      <div className="px-5 py-14 text-center">
        <div className="text-4xl">💬</div>
        <p className="mt-3 text-sm text-ink-300">No chats yet.</p>
        <p className="text-sm text-ink-400">Say hi to someone {people.some((p) => p.online) ? 'who is online ' : ''}from Discover.</p>
        <Link to="/" className="btn-primary mt-5">Find people</Link>
      </div>
    );
  }

  return (
    <ul className="px-2">
      {conversations.map((c) => (
        <li key={c.key}>
          <Link to={c.person ? `/chat/${c.person.id}` : '#'} className="flex items-center gap-3 rounded-2xl px-3 py-3 transition hover:bg-white/5">
            <Avatar user={c.person ?? { name: c.name, avatarUrl: null }} size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <span className={`truncate ${c.unread ? 'font-bold' : 'font-semibold'}`}>{c.person?.name ?? c.name}</span>
                <span className={`shrink-0 text-[11px] ${c.unread ? 'text-brand-400' : 'text-ink-400'}`}>{shortTime(c.timestamp)}</span>
              </div>
              <div className="mt-0.5 flex items-center justify-between gap-2">
                <span className={`truncate text-sm ${c.unread ? 'text-white' : 'text-ink-400'}`}>
                  {c.lastMine && 'You: '}
                  {c.preview}
                </span>
                {c.unread > 0 && (
                  <span className="min-w-[20px] shrink-0 rounded-full bg-brand-500 px-1.5 text-center text-[11px] font-bold leading-5">{c.unread}</span>
                )}
              </div>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function WibeConversations() {
  return <ConversationListView {...useWibeConversations()} />;
}

function LocalConversations() {
  return <ConversationListView {...useLocalConversations()} />;
}

export function Chats() {
  const { engine } = useChatStatus();
  return (
    <div>
      <PageHeader title="Chats" />
      {engine === 'wibe' ? <WibeConversations /> : engine === 'local' ? <LocalConversations /> : <ChatUnavailable />}
    </div>
  );
}
