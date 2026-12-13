import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Compass, MessageCircle, Phone, UserRound } from 'lucide-react';
import { useChatStatus } from '../context/ChatContext';
import { useRealtime } from '../context/RealtimeContext';
import { useWibeConversations } from '../chat/wibeEngine';
import { useLocalConversations } from '../chat/localEngine';
import { ThemeToggle } from './ThemeToggle';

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

const NAV = [
  { to: '/', label: 'Discover', icon: Compass, end: true },
  { to: '/chats', label: 'Chats', icon: MessageCircle, badge: true },
  { to: '/calls', label: 'Calls', icon: Phone },
  { to: '/me', label: 'Profile', icon: UserRound },
];

/**
 * App shell. Phones: content + bottom tab bar. Tablets and PCs (md+): a left sidebar and a
 * full-width content area, so every page uses the room it has.
 */
export function Layout() {
  const { connected } = useRealtime();
  const { pathname } = useLocation();
  const chatActive = pathname.startsWith('/chat');
  const inThread = pathname.startsWith('/chat/');
  return (
    <div className="flex h-[100dvh] bg-ink-950">
      <aside className="hidden w-[76px] shrink-0 flex-col border-r border-white/[0.06] px-3 py-6 md:flex lg:w-[248px] lg:px-5">
        <div className="flex items-center gap-2.5 px-2 lg:px-1">
          <img src="/pulse.svg" alt="" className="h-9 w-9 rounded-xl" />
          <span className="hidden text-[17px] font-medium tracking-tight lg:inline">Pulse</span>
        </div>
        <nav className="mt-10 flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon, end, badge }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex items-center justify-center gap-3.5 rounded-xl px-3 py-3 text-[15px] transition lg:justify-start ${
                  isActive || (badge && chatActive) ? 'bg-white/[0.06] text-white' : 'text-ink-400 hover:bg-white/[0.03] hover:text-white'
                }`
              }
            >
              <span className="relative">
                <Icon className="h-[21px] w-[21px]" strokeWidth={1.6} />
                {badge && <UnreadBadge />}
              </span>
              <span className="hidden lg:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
        <ThemeToggle
          withLabel
          className="mt-auto flex items-center justify-center gap-3.5 rounded-xl px-3 py-3 text-[15px] text-ink-400 transition hover:bg-white/[0.03] hover:text-white lg:justify-start"
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {!connected && (
          <div className="border-b border-white/[0.06] px-4 py-1.5 text-center text-xs text-ink-400">Reconnecting…</div>
        )}
        <main className="no-scrollbar min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </main>
        {!inThread && (
          <nav className="grid grid-cols-4 border-t border-white/[0.06] bg-ink-950 pb-[env(safe-area-inset-bottom)] md:hidden">
            {NAV.map(({ to, label, icon: Icon, end, badge }) => (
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
        )}
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-10 flex items-end justify-between bg-ink-950/95 px-5 pb-4 pt-8 backdrop-blur-sm md:px-8 md:pt-10">
      <div>
        <h1 className="page-title md:text-[46px]">{title}</h1>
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
