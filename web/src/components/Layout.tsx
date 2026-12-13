import { NavLink, Outlet } from 'react-router-dom';
import { Compass, MessageCircle, Phone, UserRound } from 'lucide-react';
import { useChatStatus } from '../context/ChatContext';
import { useRealtime } from '../context/RealtimeContext';
import { useWibeConversations } from '../chat/wibeEngine';
import { useLocalConversations } from '../chat/localEngine';

const WibeUnread = () => <Badge count={useWibeConversations().totalUnread} />;
const LocalUnread = () => <Badge count={useLocalConversations().totalUnread} />;

function UnreadBadge() {
  const { engine } = useChatStatus();
  return engine === 'wibe' ? <WibeUnread /> : engine === 'local' ? <LocalUnread /> : null;
}

function Badge({ count: totalUnread }: { count: number }) {
  if (!totalUnread) return null;
  return (
    <span className="absolute -right-2 -top-1 min-w-[18px] rounded-full bg-brand-500 px-1 text-center text-[10px] font-semibold leading-[18px] text-ink-950">
      {totalUnread > 99 ? '99+' : totalUnread}
    </span>
  );
}

export function Layout() {
  const { connected } = useRealtime();
  const items = [
    { to: '/', label: 'Discover', icon: Compass, end: true },
    { to: '/chats', label: 'Chats', icon: MessageCircle, badge: true },
    { to: '/calls', label: 'Calls', icon: Phone },
    { to: '/me', label: 'Profile', icon: UserRound },
  ];
  return (
    <div className="mx-auto flex h-[100dvh] max-w-lg flex-col border-x border-white/[0.05] bg-ink-950">
      {!connected && (
        <div className="border-b border-white/[0.06] px-4 py-1.5 text-center text-xs text-ink-400">Reconnecting…</div>
      )}
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <nav className="grid grid-cols-4 border-t border-white/[0.06] bg-ink-950 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-3 text-[11px] font-medium transition ${isActive ? 'text-white' : 'text-ink-600 hover:text-ink-300'}`
            }
          >
            <span className="relative">
              <Icon className="h-[21px] w-[21px]" strokeWidth={1.6} />
              {badge && <UnreadBadge />}
            </span>
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex items-end justify-between bg-ink-950/95 px-5 pb-4 pt-8 backdrop-blur-sm">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function ChatUnavailable() {
  const { error, retry } = useChatStatus();
  return (
    <div className="card mx-5 mt-6 p-5 text-sm">
      <div className="font-medium">Chat is getting ready</div>
      <p className="mt-1 text-ink-400">
        {error ?? 'Connecting to the chat service…'} We'll keep trying on our own. Calls still work in the meantime.
      </p>
      <button onClick={retry} className="btn-ghost mt-4 h-10 px-5 text-sm">
        Try now
      </button>
    </div>
  );
}
