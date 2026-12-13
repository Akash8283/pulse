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
  return { text: c.status === 'rejected' ? 'Declined' : 'Missed', tone: 'text-red-400' };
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
    <div>
      <PageHeader title="Calls" subtitle="Your recent voice and video calls" />
      {error && <p className="px-5 text-sm text-red-300">{error}</p>}
      {calls === null ? (
        <div className="space-y-2 px-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-ink-900" />
          ))}
        </div>
      ) : calls.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <div className="text-4xl">📞</div>
          <p className="mt-3 text-sm text-ink-300">No calls yet.</p>
          <p className="text-sm text-ink-400">Tap the phone or camera on anyone's profile to call them.</p>
        </div>
      ) : (
        <ul className="px-2">
          {calls.map((c) => {
            const other = person(c.other.id) ?? c.other;
            const { text, tone } = describe(c);
            const missedIncoming = !c.outgoing && c.status !== 'completed';
            const DirIcon = missedIncoming ? PhoneMissed : c.outgoing ? PhoneOutgoing : PhoneIncoming;
            return (
              <li key={c.id} className="flex items-center gap-3 rounded-2xl px-3 py-3 hover:bg-white/5">
                <Link to={`/u/${other.id}`}>
                  <Avatar user={other} size="md" />
                </Link>
                <div className="min-w-0 flex-1">
                  <div className={`truncate font-semibold ${missedIncoming ? 'text-red-400' : ''}`}>{other.name}</div>
                  <div className={`flex items-center gap-1.5 text-xs ${tone}`}>
                    <DirIcon className="h-3.5 w-3.5" />
                    {c.type === 'video' ? 'Video' : 'Voice'} · {text} · {shortTime(c.startedAt)}
                  </div>
                </div>
                <button
                  onClick={() => startCall(other, c.type)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink-300 hover:bg-white/5 hover:text-emerald-400"
                  aria-label={`Call ${other.name} back`}
                >
                  {c.type === 'video' ? <Video className="h-5 w-5" /> : <Phone className="h-5 w-5" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
