import { useEffect, useState } from 'react';
import { PulseCallRoom } from './PulseCallRoom';
import { Mic, Phone, PhoneOff, Video } from 'lucide-react';
import { useCall } from '../context/CallContext';
import { duration } from '../lib/format';
import { Avatar } from './Avatar';

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular-nums">{duration(Math.max(0, Math.floor((now - since) / 1000)))}</span>;
}

function Ripple({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex items-center justify-center">
      <span className="absolute h-32 w-32 animate-ripple rounded-full border border-white/25" />
      <span className="absolute h-32 w-32 animate-ripple rounded-full border border-white/25 [animation-delay:1.3s]" />
      {children}
    </div>
  );
}

/** The in-call screen. A voice call grows into a full video view as soon as anyone turns a camera on. */
function ActiveCall() {
  const { call, hangUp } = useCall();
  const [cameraOn, setCameraOn] = useState(false);
  const [deviceError, setDeviceError] = useState<string | null>(null);
  if (call.phase !== 'active') return null;
  const { peer, type } = call;
  const TypeIcon = type === 'video' || cameraOn ? Video : Mic;
  const showVideo = type === 'video' || cameraOn;
  return (
    <div className="force-dark fixed inset-0 z-50 flex flex-col bg-ink-950 text-white">
      <div className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-3">
        <Avatar user={peer} size="xs" showStatus={false} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{peer.name}</div>
          <div className="flex items-center gap-1.5 text-xs text-ink-400">
            <TypeIcon className="h-3 w-3" /> {showVideo ? 'Video call' : 'Voice call'} · <Timer since={call.startedAt} />
          </div>
        </div>
        <button onClick={hangUp} className="flex h-10 items-center gap-2 rounded-full bg-stop px-4 text-sm font-medium text-white transition hover:brightness-110">
          <PhoneOff className="h-4 w-4" /> End
        </button>
      </div>
      {deviceError && (
        <button onClick={() => setDeviceError(null)} className="border-b border-stop/20 bg-stop/10 px-4 py-2.5 text-left text-xs leading-relaxed text-stop-soft">
          {deviceError} <span className="text-ink-400">Tap to hide.</span>
        </button>
      )}
      {!showVideo && (
        <div className="flex flex-col items-center gap-3 pt-10">
          <Ripple>
            <Avatar user={peer} size="xl" showStatus={false} />
          </Ripple>
          <div className="mt-6 font-display text-4xl">{peer.name}</div>
        </div>
      )}
      <div className={showVideo ? 'min-h-0 flex-1' : 'mt-auto'}>
        <PulseCallRoom
          token={call.token}
          serverUrl={call.serverUrl}
          video={type === 'video'}
          onLeave={hangUp}
          onCameraChange={setCameraOn}
          onDeviceError={setDeviceError}
          style={{ height: showVideo ? '100%' : '220px' }}
        />
      </div>
    </div>
  );
}

/** Ringing, connecting and in-call screens, shown above the whole app */
export function CallScreen() {
  const { call, notice, accept, reject, hangUp } = useCall();

  if (call.phase === 'idle') {
    return notice ? (
      <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4">
        <div className="animate-slide-up rounded-full border border-white/[0.08] bg-ink-850 px-5 py-2.5 text-sm shadow-2xl shadow-black/50">
          {notice}
        </div>
      </div>
    ) : null;
  }

  const { peer, type } = call;
  const TypeIcon = type === 'video' ? Video : Mic;

  if (call.phase === 'active') return <ActiveCall key={call.token} />;

  const incoming = call.phase === 'incoming';
  const status =
    call.phase === 'connecting'
      ? 'Connecting…'
      : incoming
        ? `Incoming ${type === 'video' ? 'video' : 'voice'} call`
        : call.callId
          ? 'Ringing…'
          : 'Calling…';

  return (
    <div className="force-dark fixed inset-0 z-50 flex flex-col items-center justify-between bg-ink-950 px-6 py-8 text-white sm:py-14">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-600">
        <TypeIcon className="h-3.5 w-3.5" strokeWidth={1.6} /> Pulse {type === 'video' ? 'video' : 'voice'} call
      </div>

      <div className="flex flex-col items-center gap-8">
        <Ripple>
          <Avatar user={peer} size="xl" showStatus={false} />
        </Ripple>
        <div className="text-center">
          <div className="font-display text-5xl leading-none">{peer.name}</div>
          <div className="mt-3 text-sm text-ink-400">{status}</div>
        </div>
      </div>

      {incoming ? (
        <div className="flex w-full max-w-xs items-center justify-between">
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={reject}
              aria-label="Decline"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-stop text-white transition hover:brightness-110 active:scale-95"
            >
              <PhoneOff className="h-6 w-6" strokeWidth={1.8} />
            </button>
            <span className="text-xs text-ink-400">Decline</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              onClick={accept}
              aria-label="Accept"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-go text-white transition hover:brightness-110 active:scale-95"
            >
              {type === 'video' ? <Video className="h-6 w-6" strokeWidth={1.8} /> : <Phone className="h-6 w-6" strokeWidth={1.8} />}
            </button>
            <span className="text-xs text-ink-400">Accept</span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <button
            onClick={hangUp}
            aria-label="Cancel call"
            className="flex h-16 w-16 items-center justify-center rounded-full bg-stop text-white transition hover:brightness-110 active:scale-95"
          >
            <PhoneOff className="h-6 w-6" strokeWidth={1.8} />
          </button>
          <span className="text-xs text-ink-400">{call.phase === 'connecting' ? 'Hang up' : 'Cancel'}</span>
        </div>
      )}
    </div>
  );
}
