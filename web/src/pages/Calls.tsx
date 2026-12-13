import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PhoneIncoming, PhoneMissed, PhoneOutgoing, Phone, Video } from 'lucide-react';
import { api, type CallHistoryItem } from '../lib/api';
import { useCall } from '../context/CallContext';
import { useRealtime } from '../context/RealtimeContext';
import { PageHeader } from '../components/Layout';
import { Avatar } from '../components/Avatar';
import { duration, shortTime } from '../lib/format';

function describe(c: CallHistoryItem): { text: string; tone: string } {
  if (c.status === 'completed') return { text: c.duration ? duration(c.duration) : 'Connected', tone: 'text-ink-400' };
  if (c.outgoing) {
    const map = { missed: 'No answer', rejected: 'Declined', cancelled: 'Cancelled', busy: 'Busy', unavailable: 'Offline' } as const;
    return { text: map[c.status as keyof typeof map] ?? c.status, tone: 'text-ink-400' };
  }
  return { text: c.status === 'rejected' ? 'Declined' : 'Missed', tone: 'text-[#d9786f]' };
}

export function Calls() {
  const [calls, setCalls] = useState<CallHistoryItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { call, startCall } = useCall();
  const { person } = useRealtime();

  // Reload whenever a call finishes
  useEffect(() => {
    if (call.phase !== 'idle') return;
    const t = setTimeout(() => {
      api<{ calls: CallHistoryItem[] }>('/calls/history')
        .then((r) => setCalls(r.calls))
        .catch((e) => setError(e.message));
    }, 400);
    return () => clearTimeout(t);
  }, [call.phase]);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <PageHeader title="Calls" subtitle="Your recent voice and video calls" />
      {error && <p className="px-5 text-sm text-red-300">{error}</p>}
      {calls === null ? (
        <div className="space-y-2 px-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-ink-900" />
          ))}
        </div>
      ) : calls.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <p className="font-display text-3xl">No calls yet</p>
          <p className="mt-2 text-sm text-ink-400">Tap the phone or camera on anyone's profile to call them.</p>
        </div>
      ) : (
        <ul className="divide-y divide-white/[0.05] px-5 md:px-8">
          {calls.map((c) => {
            const other = person(c.other.id) ?? c.other;
            const { text, tone } = describe(c);
            const missedIncoming = !c.outgoing && c.status !== 'completed';
            const DirIcon = missedIncoming ? PhoneMissed : c.outgoing ? PhoneOutgoing : PhoneIncoming;
            return (
              <li key={c.id} className="flex items-center gap-3.5 py-3.5">
                <Link to={`/u/${other.id}`}>
                  <Avatar user={other} size="md" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[15px] font-medium ${missedIncoming ? 'text-[#d9786f]' : ''}`}>{other.name}</div>
                  <div className={`mt-0.5 flex items-center gap-1.5 text-xs ${tone}`}>
                    <DirIcon className="h-3.5 w-3.5" strokeWidth={1.6} />
                    {c.type === 'video' ? 'Video' : 'Voice'} · {text} · {shortTime(c.startedAt)}
                  </div>
                </div>
                <button
                  onClick={() => startCall(other, c.type)}
                  className="icon-btn"
                  aria-label={`Call ${other.name} back`}
                >
                  {c.type === 'video' ? <Video className="h-5 w-5" strokeWidth={1.6} /> : <Phone className="h-5 w-5" strokeWidth={1.6} />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
