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
    <span className="absolute -right-2 -top-1 min-w-[18px] rounded-full bg-brand-500 px-1 text-center text-[10px] font-bold leading-[18px]">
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
    <div className="mx-auto flex h-full max-w-lg flex-col border-x border-white/5 bg-ink-950/60">
      {!connected && (
        <div className="bg-amber-500/15 px-4 py-1.5 text-center text-xs font-medium text-amber-300">Reconnecting…</div>
      )}
      <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
        <Outlet />
      </main>
      <nav className="grid grid-cols-4 border-t border-white/5 bg-ink-900/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold transition ${isActive ? 'text-brand-400' : 'text-ink-400 hover:text-ink-300'}`
            }
          >
            <span className="relative">
              <Icon className="h-[22px] w-[22px]" />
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
    <header className="sticky top-0 z-10 flex items-end justify-between bg-ink-950/85 px-5 pb-3 pt-6 backdrop-blur">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-400">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function ChatUnavailable() {
  const { error, retry } = useChatStatus();
  return (
    <div className="mx-5 mt-6 rounded-3xl border border-amber-500/20 bg-amber-500/10 p-5 text-sm">
      <div className="font-semibold text-amber-300">Chat is getting ready</div>
      <p className="mt-1 text-ink-300">
        {error ?? 'Connecting to the chat service…'} We'll keep trying on our own. Calls still work in the meantime.
      </p>
      <button onClick={retry} className="btn-ghost mt-3 py-2">
        Try now
      </button>
    </div>
  );
}
