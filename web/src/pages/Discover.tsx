import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, MessageCircle, Phone, Video } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext';
import { useCall } from '../context/CallContext';
import { PageHeader } from '../components/Layout';
import { Avatar, initials } from '../components/Avatar';
import { lastSeenText } from '../lib/format';
import type { User } from '../lib/api';

type Filter = 'all' | 'online' | 'dating' | 'friends';

function PersonCard({ person }: { person: User }) {
  const navigate = useNavigate();
  const { startCall } = useCall();
  return (
    <div className="group overflow-hidden rounded-2xl border border-white/[0.06] bg-ink-900">
      <Link to={`/u/${person.id}`} className="relative block aspect-[4/5] overflow-hidden">
        {person.avatarUrl ? (
          <img src={person.avatarUrl} alt="" className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-[1.03]" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-ink-850 font-display text-6xl text-ink-600">
            {initials(person.name)}
          </div>
        )}
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t to-transparent p-3.5 pt-12 ${person.avatarUrl ? 'from-black/80 text-paper' : 'from-ink-900 text-white'}`}>
          <div className="flex items-center gap-1.5">
            <span className="truncate font-display text-[22px] leading-none">
              {person.name.split(' ')[0]}
              {person.age ? `, ${person.age}` : ''}
            </span>
            {person.online && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-go" />}
          </div>
          <div className={`mt-1.5 flex items-center gap-1 truncate text-[11px] ${person.avatarUrl ? 'text-paper/70' : 'text-ink-400'}`}>
            {person.city ? (
              <>
                <MapPin className="h-3 w-3" /> {person.city}
              </>
            ) : person.online ? (
              'Online now'
            ) : (
              lastSeenText(person.lastSeen)
            )}
          </div>
        </div>
      </Link>
      <div className="grid grid-cols-3 divide-x divide-white/[0.06] border-t border-white/[0.06]">
        <button onClick={() => navigate(`/chat/${person.id}`)} className="flex justify-center py-3 text-ink-400 transition hover:bg-white/[0.04] hover:text-white" aria-label={`Chat with ${person.name}`}>
          <MessageCircle className="h-[17px] w-[17px]" strokeWidth={1.6} />
        </button>
        <button onClick={() => startCall(person, 'audio')} className="flex justify-center py-3 text-ink-400 transition hover:bg-white/[0.04] hover:text-white" aria-label={`Voice call ${person.name}`}>
          <Phone className="h-[17px] w-[17px]" strokeWidth={1.6} />
        </button>
        <button onClick={() => startCall(person, 'video')} className="flex justify-center py-3 text-ink-400 transition hover:bg-white/[0.04] hover:text-white" aria-label={`Video call ${person.name}`}>
          <Video className="h-[17px] w-[17px]" strokeWidth={1.6} />
        </button>
      </div>
    </div>
  );
}

export function Discover() {
  const { people, peopleLoading } = useRealtime();
  const [filter, setFilter] = useState<Filter>('all');
  const onlineCount = people.filter((p) => p.online).length;

  const shown = useMemo(
    () =>
      people.filter((p) =>
        filter === 'all' ? true : filter === 'online' ? p.online : p.lookingFor === filter,
      ),
    [people, filter],
  );

  const filters: [Filter, string][] = [
    ['all', 'Everyone'],
    ['online', `Online · ${onlineCount}`],
    ['dating', 'Dating'],
    ['friends', 'Friends'],
  ];

  return (
    <div>
      <PageHeader title="Discover" subtitle="People you can talk to right now" />
      {onlineCount > 0 && (
        <div className="no-scrollbar flex gap-4 overflow-x-auto px-5 pb-4 md:px-8">
          {people
            .filter((p) => p.online)
            .map((p) => (
              <Link key={p.id} to={`/u/${p.id}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
                <div className="rounded-full p-[2px] ring-1 ring-white/20">
                  <Avatar user={p} size="md" />
                </div>
                <span className="w-full truncate text-center text-[11px] text-ink-400">{p.name.split(' ')[0]}</span>
              </Link>
            ))}
        </div>
      )}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-4 md:px-8 md:pb-6">
        {filters.map(([value, label]) => (
          <button key={value} onClick={() => setFilter(value)} className={`chip shrink-0 ${filter === value ? 'chip-on' : ''}`}>
            {label}
          </button>
        ))}
      </div>

      {peopleLoading ? (
        <div className="grid grid-cols-2 gap-3 px-5 sm:grid-cols-3 md:gap-4 md:px-8 lg:grid-cols-4 2xl:grid-cols-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-2xl bg-ink-900" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="px-5 py-16 text-center text-sm text-ink-400">
          {people.length === 0 ? 'No one else is here yet. Invite a friend to try Pulse with you.' : 'No one matches this filter right now.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-5 pb-6 sm:grid-cols-3 md:gap-4 md:px-8 md:pb-10 lg:grid-cols-4 2xl:grid-cols-5">
          {shown.map((p) => (
            <PersonCard key={p.id} person={p} />
          ))}
        </div>
      )}
    </div>
  );
}
