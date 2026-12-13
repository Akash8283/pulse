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
    <div className="card group overflow-hidden">
      <Link to={`/u/${person.id}`} className="relative block aspect-[4/5] overflow-hidden">
        {person.avatarUrl ? (
          <img src={person.avatarUrl} alt="" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-brand-500/50 to-grape-500/50 text-5xl font-extrabold">
            {initials(person.name)}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent p-3 pt-10">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-base font-bold">
              {person.name.split(' ')[0]}
              {person.age ? `, ${person.age}` : ''}
            </span>
            {person.online && <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />}
          </div>
          <div className="mt-0.5 flex items-center gap-1 truncate text-[11px] text-ink-300">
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
      <div className="grid grid-cols-3 border-t border-white/5">
        <button onClick={() => navigate(`/chat/${person.id}`)} className="flex justify-center py-2.5 text-ink-300 hover:bg-white/5 hover:text-brand-400" aria-label={`Chat with ${person.name}`}>
          <MessageCircle className="h-[18px] w-[18px]" />
        </button>
        <button onClick={() => startCall(person, 'audio')} className="flex justify-center py-2.5 text-ink-300 hover:bg-white/5 hover:text-emerald-400" aria-label={`Voice call ${person.name}`}>
          <Phone className="h-[18px] w-[18px]" />
        </button>
        <button onClick={() => startCall(person, 'video')} className="flex justify-center py-2.5 text-ink-300 hover:bg-white/5 hover:text-grape-400" aria-label={`Video call ${person.name}`}>
          <Video className="h-[18px] w-[18px]" />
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
    ['dating', '💘 Dating'],
    ['friends', '🤝 Friends'],
  ];

  return (
    <div>
      <PageHeader title="Discover" subtitle="People you can chat or call right now" />
      {onlineCount > 0 && (
        <div className="no-scrollbar flex gap-4 overflow-x-auto px-5 pb-4">
          {people
            .filter((p) => p.online)
            .map((p) => (
              <Link key={p.id} to={`/u/${p.id}`} className="flex w-16 shrink-0 flex-col items-center gap-1.5">
                <div className="rounded-full bg-gradient-to-br from-brand-500 to-grape-500 p-[2px]">
                  <div className="rounded-full bg-ink-950 p-[2px]">
                    <Avatar user={p} size="md" />
                  </div>
                </div>
                <span className="w-full truncate text-center text-[11px] text-ink-300">{p.name.split(' ')[0]}</span>
              </Link>
            ))}
        </div>
      )}
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-5 pb-4">
        {filters.map(([value, label]) => (
          <button key={value} onClick={() => setFilter(value)} className={`chip shrink-0 ${filter === value ? 'chip-on' : ''}`}>
            {label}
          </button>
        ))}
      </div>

      {peopleLoading ? (
        <div className="grid grid-cols-2 gap-3 px-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="aspect-[4/5] animate-pulse rounded-3xl bg-ink-900" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <div className="px-5 py-16 text-center text-sm text-ink-400">
          {people.length === 0 ? 'No one else has joined yet. Invite a friend to try Pulse with you!' : 'No one matches this filter right now.'}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-5 pb-6">
          {shown.map((p) => (
            <PersonCard key={p.id} person={p} />
          ))}
        </div>
      )}
    </div>
  );
}
