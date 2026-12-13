/**
 * One-to-one calls. Our Socket.IO server rings the other person and relays
 * accept / reject / cancel / hang-up; Wibe Chat carries the audio and video once
 * both sides have joined the call room with their own token.
 */
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type User } from '../lib/api';
import { playEndTone, playRingback, playRingtone, stopTone } from '../lib/tones';
import { useRealtime } from './RealtimeContext';

export type CallType = 'audio' | 'video';

export type CallState =
  | { phase: 'idle' }
  | { phase: 'outgoing'; peer: User; type: CallType; callId?: string }
  | { phase: 'incoming'; peer: User; type: CallType; callId: string }
  | { phase: 'connecting'; peer: User; type: CallType; callId: string }
  | { phase: 'active'; peer: User; type: CallType; callId: string; token: string; serverUrl: string; startedAt: number };

interface CallValue {
  call: CallState;
  /** A short message after a call ends ("Call declined", "No answer"…) */
  notice: string | null;
  startCall: (peer: User, type: CallType) => void;
  accept: () => void;
  reject: () => void;
  hangUp: () => void;
}

const CallContext = createContext<CallValue | null>(null);

export function CallProvider({ children }: { children: ReactNode }) {
  const { socket } = useRealtime();
  const [call, setCall] = useState<CallState>({ phase: 'idle' });
  const [notice, setNotice] = useState<string | null>(null);
  const callRef = useRef(call);
  callRef.current = call;

  const finish = useCallback((message: string | null) => {
    stopTone();
    if (message) playEndTone();
    setCall({ phase: 'idle' });
    setNotice(message);
    if (message) setTimeout(() => setNotice((n) => (n === message ? null : n)), 3500);
  }, []);

  const join = useCallback(
    async (peer: User, type: CallType, callId: string, room: string) => {
      stopTone();
      setCall({ phase: 'connecting', peer, type, callId });
      try {
        const r = await api<{ token: string; server_url: string }>('/calls/token', { method: 'POST', body: { room } });
        if (callRef.current.phase === 'idle') return; // ended while we were fetching the token
        setCall({ phase: 'active', peer, type, callId, token: r.token, serverUrl: r.server_url, startedAt: Date.now() });
      } catch (e) {
        socket?.emit('call:end', { callId });
        finish((e as Error).message);
      }
    },
    [socket, finish],
  );

  useEffect(() => {
    if (!socket) return;
    const sameCall = (callId: string) => 'callId' in callRef.current && callRef.current.callId === callId;

    const onIncoming = ({ callId, type, from }: { callId: string; type: CallType; from: User }) => {
      if (callRef.current.phase !== 'idle') return; // the server already rejects a second call as busy
      setCall({ phase: 'incoming', peer: { ...from, online: true }, type, callId });
      playRingtone();
    };
    const onAccepted = ({ callId, room }: { callId: string; room: string }) => {
      const c = callRef.current;
      if (c.phase === 'outgoing' && c.callId === callId) join(c.peer, c.type, callId, room);
    };
    const onRejected = ({ callId }: { callId: string }) => sameCall(callId) && finish('Call declined');
    const onCancelled = ({ callId }: { callId: string }) => sameCall(callId) && finish('Missed call');
    const onMissed = ({ callId }: { callId: string }) =>
      sameCall(callId) && finish(callRef.current.phase === 'outgoing' ? 'No answer' : 'Missed call');
    const onElsewhere = ({ callId }: { callId: string }) => sameCall(callId) && finish(null);
    const onEnded = ({ callId, reason }: { callId: string; reason: string }) =>
      sameCall(callId) && finish(reason === 'self' ? 'Call ended' : reason === 'disconnected' ? 'Connection lost' : 'Call ended');

    socket.on('call:incoming', onIncoming);
    socket.on('call:accepted', onAccepted);
    socket.on('call:rejected', onRejected);
    socket.on('call:cancelled', onCancelled);
    socket.on('call:missed', onMissed);
    socket.on('call:answered-elsewhere', onElsewhere);
    socket.on('call:ended', onEnded);
    return () => {
      socket.off('call:incoming', onIncoming);
      socket.off('call:accepted', onAccepted);
      socket.off('call:rejected', onRejected);
      socket.off('call:cancelled', onCancelled);
      socket.off('call:missed', onMissed);
      socket.off('call:answered-elsewhere', onElsewhere);
      socket.off('call:ended', onEnded);
    };
  }, [socket, join, finish]);

  // Flash the tab title while a call rings in a background tab
  useEffect(() => {
    if (call.phase !== 'incoming') return;
    const original = document.title;
    let on = false;
    const t = setInterval(() => {
      on = !on;
      document.title = on ? `📞 ${call.peer.name} is calling…` : original;
    }, 1000);
    return () => {
      clearInterval(t);
      document.title = original;
    };
  }, [call]);

  const startCall = useCallback(
    (peer: User, type: CallType) => {
      if (!socket || callRef.current.phase !== 'idle') return;
      setNotice(null);
      setCall({ phase: 'outgoing', peer, type });
      playRingback();
      socket.emit('call:invite', { toUserId: peer.id, type }, (r: { callId?: string; error?: string }) => {
        if (r.error || !r.callId) return finish(r.error ?? 'Could not start the call.');
        // The caller may have hung up before the server answered
        if (callRef.current.phase !== 'outgoing') return socket.emit('call:cancel', { callId: r.callId });
        setCall({ phase: 'outgoing', peer, type, callId: r.callId });
      });
    },
    [socket, finish],
  );

  const accept = useCallback(() => {
    const c = callRef.current;
    if (c.phase !== 'incoming' || !socket) return;
    stopTone();
    socket.emit('call:accept', { callId: c.callId }, (r: { room?: string; error?: string }) => {
      if (r.error || !r.room) return finish(r.error ?? 'This call has ended.');
      join(c.peer, c.type, c.callId, r.room);
    });
  }, [socket, join, finish]);

  const reject = useCallback(() => {
    const c = callRef.current;
    if (c.phase !== 'incoming') return;
    socket?.emit('call:reject', { callId: c.callId });
    finish(null);
  }, [socket, finish]);

  const hangUp = useCallback(() => {
    const c = callRef.current;
    if (c.phase === 'idle') return;
    if (c.phase === 'outgoing') {
      if (c.callId) socket?.emit('call:cancel', { callId: c.callId });
      return finish('Call cancelled');
    }
    if ('callId' in c) socket?.emit('call:end', { callId: c.callId });
    finish('Call ended');
  }, [socket, finish]);

  return (
    <CallContext.Provider value={{ call, notice, startCall, accept, reject, hangUp }}>{children}</CallContext.Provider>
  );
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall outside CallProvider');
  return ctx;
}
