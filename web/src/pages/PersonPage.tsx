import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin, MessageCircle, Phone, Video } from 'lucide-react';
import { useRealtime } from '../context/RealtimeContext';
import { useCall } from '../context/CallContext';
import { Avatar } from '../components/Avatar';
import { lastSeenText } from '../lib/format';

const LOOKING_LABEL = { dating: '💘 Dating', friends: '🤝 Friends', chat: '💬 Just chat', networking: '💼 Networking' };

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
    <div className="pb-10">
      <div className="relative h-56 bg-gradient-to-br from-brand-500/40 via-grape-500/30 to-ink-950">
        <button onClick={() => navigate(-1)} className="absolute left-4 top-5 flex h-10 w-10 items-center justify-center rounded-full bg-black/30 backdrop-blur" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </button>
      </div>
      <div className="-mt-16 flex flex-col items-center px-5 text-center">
        <div className="rounded-full border-4 border-ink-950">
          <Avatar user={p} size="xl" />
        </div>
        <h1 className="mt-3 text-2xl font-extrabold">
          {p.name}
          {p.age ? <span className="font-medium text-ink-300">, {p.age}</span> : null}
        </h1>
        <div className={`mt-1 text-sm ${p.online ? 'text-emerald-400' : 'text-ink-400'}`}>{p.online ? '● Online now' : lastSeenText(p.lastSeen)}</div>
        {p.city && (
          <div className="mt-1 flex items-center gap-1 text-sm text-ink-300">
            <MapPin className="h-3.5 w-3.5" /> {p.city}
          </div>
        )}

        <div className="mt-6 flex gap-4">
          <button onClick={() => navigate(`/chat/${p.id}`)} className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-800 hover:bg-ink-700" aria-label="Chat">
            <MessageCircle className="h-6 w-6 text-brand-400" />
          </button>
          <button onClick={() => startCall(p, 'audio')} className="flex h-14 w-14 items-center justify-center rounded-full bg-ink-800 hover:bg-ink-700" aria-label="Voice call">
            <Phone className="h-6 w-6 text-emerald-400" />
          </button>
          <button onClick={() => startCall(p, 'video')} className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-grape-500 shadow-glow" aria-label="Video call">
            <Video className="h-6 w-6" />
          </button>
        </div>
      </div>

      <div className="mt-8 space-y-4 px-5">
        {p.lookingFor && (
          <div className="card p-4">
            <div className="label">Here for</div>
            <div className="text-sm">{LOOKING_LABEL[p.lookingFor]}</div>
          </div>
        )}
        <div className="card p-4">
          <div className="label">About</div>
          <p className="whitespace-pre-line text-sm text-ink-300">{p.bio || `${p.name.split(' ')[0]} hasn't written a bio yet.`}</p>
        </div>
        {p.interests.length > 0 && (
          <div className="card p-4">
            <div className="label">Interests</div>
            <div className="flex flex-wrap gap-2">
              {p.interests.map((i) => (
                <span key={i} className="chip chip-on">{i}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
