import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, MessageCircle, Phone, Video } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext';
import { useCall } from '../context/CallContext';
import { Avatar } from '../components/Avatar';
import { lastSeenText } from '../lib/format';

const LOOKING_LABEL = { dating: 'Dating', friends: 'Friends', chat: 'Just chatting', networking: 'Networking' };

export function PersonPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { person, peopleLoading } = useRealtime();
  const { startCall } = useCall();
  const p = person(id!);

  if (!p) {
    return <div className="p-10 text-center text-sm text-ink-400">{peopleLoading ? 'Loading…' : 'This profile is not available.'}</div>;
  }

  return (
    <div className="mx-auto w-full max-w-2xl pb-10">
      <div className="relative h-28">
        <button onClick={() => navigate(-1)} className="icon-btn absolute left-3 top-5" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-col items-center px-5 text-center">
        <div>
          <Avatar user={p} size="xl" />
        </div>
        <h1 className="mt-5 font-display text-[40px] leading-none">
          {p.name}
          {p.age ? <span className="text-ink-400">, {p.age}</span> : null}
        </h1>
        <div className="mt-3 flex items-center gap-1.5 text-sm text-ink-400">
          {p.online && <span className="h-1.5 w-1.5 rounded-full bg-go" />}
          {p.online ? 'Online now' : lastSeenText(p.lastSeen)}
        </div>
        {p.city && (
          <div className="mt-1 flex items-center gap-1 text-sm text-ink-400">
            <MapPin className="h-3.5 w-3.5" /> {p.city}
          </div>
        )}

        <div className="mt-7 flex gap-3">
          <button onClick={() => navigate(`/chat/${p.id}`)} className="flex h-14 w-14 items-center justify-center rounded-full border border-ink-700 transition hover:border-ink-600 hover:bg-white/[0.04]" aria-label="Chat">
            <MessageCircle className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <button onClick={() => startCall(p, 'audio')} className="flex h-14 w-14 items-center justify-center rounded-full border border-ink-700 transition hover:border-ink-600 hover:bg-white/[0.04]" aria-label="Voice call">
            <Phone className="h-5 w-5" strokeWidth={1.6} />
          </button>
          <button onClick={() => startCall(p, 'video')} className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-ink-950 transition hover:bg-[#e6e0d6]" aria-label="Video call">
            <Video className="h-5 w-5" strokeWidth={1.6} />
          </button>
        </div>
      </div>

      <div className="mt-10 space-y-3 px-5">
        {p.lookingFor && (
          <div className="card p-5">
            <div className="label">Here for</div>
            <div className="text-[15px]">{LOOKING_LABEL[p.lookingFor]}</div>
          </div>
        )}
        <div className="card p-5">
          <div className="label">About</div>
          <p className="whitespace-pre-line text-[15px] leading-relaxed text-ink-300">{p.bio || `${p.name.split(' ')[0]} hasn't written a bio yet.`}</p>
        </div>
        {p.interests.length > 0 && (
          <div className="card p-5">
            <div className="label">Interests</div>
            <div className="flex flex-wrap gap-2">
              {p.interests.map((i) => (
                <span key={i} className="chip">{i}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
