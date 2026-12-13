/**
 * Socket.IO layer: online/offline presence and call signalling.
 *
 * Wibe Chat carries the media (audio/video rooms) but has no ringing, so this module
 * implements the call life cycle itself:
 *
 *   caller ──call:invite──▶ server ──call:incoming──▶ callee (all their tabs ring)
 *   callee ──call:accept──▶ server ──call:accepted──▶ caller   → both join the Wibe room
 *   callee ──call:reject──▶ server ──call:rejected──▶ caller
 *   caller ──call:cancel──▶ server ──call:cancelled─▶ callee
 *   no answer in 30 s       server ──call:missed────▶ both
 *   either ──call:end─────▶ server ──call:ended─────▶ other side
 */
import type { Server as HttpServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server, type Socket } from 'socket.io';
import { config } from './config.js';
import { verifyToken } from './auth.js';
import { prisma, toPublicUser } from './db.js';
import { removeFromRoom } from './wibe.js';

type CallType = 'audio' | 'video';
type CallState = 'ringing' | 'active';

interface ActiveCall {
  id: string;
  room: string;
  type: CallType;
  callerId: string;
  calleeId: string;
  state: CallState;
  answeredAt?: Date;
  timer?: NodeJS.Timeout;
}

type Ack = (response: Record<string, unknown>) => void;

let io: Server;
/** userId → the sockets (tabs/devices) that user has open */
const sockets = new Map<string, Set<string>>();
/** callId → call */
const calls = new Map<string, ActiveCall>();
/** userId → the call they are in (ringing or active) */
const userCall = new Map<string, string>();

export function isOnline(userId: string): boolean {
  return (sockets.get(userId)?.size ?? 0) > 0;
}

export function onlineUserIds(): string[] {
  return [...sockets.keys()].filter(isOnline);
}

/** Whether this user is a participant of the call that owns this room (for call tokens) */
export function callForRoom(room: string, userId: string): ActiveCall | undefined {
  for (const call of calls.values()) {
    if (call.room === room && (call.callerId === userId || call.calleeId === userId)) return call;
  }
  return undefined;
}

const toUser = (userId: string) => `user:${userId}`;

/** Send an event to every tab/device of one user */
export function emitToUser(userId: string, event: string, data: unknown) {
  io?.to(toUser(userId)).emit(event, data);
}

function clearCall(call: ActiveCall) {
  if (call.timer) clearTimeout(call.timer);
  calls.delete(call.id);
  if (userCall.get(call.callerId) === call.id) userCall.delete(call.callerId);
  if (userCall.get(call.calleeId) === call.id) userCall.delete(call.calleeId);
}

async function finishCall(call: ActiveCall, status: string) {
  clearCall(call);
  const endedAt = new Date();
  const duration = call.answeredAt ? Math.round((endedAt.getTime() - call.answeredAt.getTime()) / 1000) : null;
  await prisma.callLog
    .update({ where: { room: call.room }, data: { status, endedAt, duration, answeredAt: call.answeredAt } })
    .catch(() => undefined);
}

async function endActiveCall(call: ActiveCall, endedBy: string, reason: string) {
  const other = call.callerId === endedBy ? call.calleeId : call.callerId;
  io.to(toUser(other)).emit('call:ended', { callId: call.id, reason });
  io.to(toUser(endedBy)).emit('call:ended', { callId: call.id, reason: 'self' });
  await finishCall(call, 'completed');
  // Make sure nobody stays connected to the media room
  const users = await prisma.user.findMany({ where: { id: { in: [call.callerId, call.calleeId] } } });
  await Promise.all(users.map((u) => removeFromRoom(call.room, u.email)));
}

export function setupRealtime(server: HttpServer) {
  io = new Server(server, { cors: { origin: config.clientOrigins, credentials: true } });

  io.use((socket, next) => {
    const userId = verifyToken(String(socket.handshake.auth?.token ?? ''));
    if (!userId) return next(new Error('unauthorized'));
    socket.data.userId = userId;
    next();
  });

  io.on('connection', (socket: Socket) => {
    const userId: string = socket.data.userId;
    socket.join(toUser(userId));

    const wasOnline = isOnline(userId);
    if (!sockets.has(userId)) sockets.set(userId, new Set());
    sockets.get(userId)!.add(socket.id);
    if (!wasOnline) io.emit('presence', { userId, online: true });
    socket.emit('presence:list', { online: onlineUserIds() });

    // A call already ringing for this user (they opened a new tab) rings here too
    const pending = userCall.get(userId);
    const pendingCall = pending ? calls.get(pending) : undefined;
    if (pendingCall && pendingCall.state === 'ringing' && pendingCall.calleeId === userId) {
      prisma.user.findUnique({ where: { id: pendingCall.callerId } }).then((caller) => {
        if (caller) socket.emit('call:incoming', { callId: pendingCall.id, type: pendingCall.type, from: toPublicUser(caller) });
      });
    }

    // Backup chat: "typing…" goes straight to the other person
    socket.on('chat:typing', ({ to, typing }: { to: string; typing: boolean }) => {
      if (typeof to === 'string' && to !== userId) io.to(toUser(to)).emit('chat:typing', { from: userId, typing: !!typing });
    });

    socket.on('call:invite', async ({ toUserId, type }: { toUserId: string; type: CallType }, ack: Ack) => {
      try {
        if (type !== 'audio' && type !== 'video') return ack({ error: 'Unknown call type.' });
        if (toUserId === userId) return ack({ error: "You can't call yourself." });
        if (userCall.has(userId)) return ack({ error: 'You are already in a call.' });
        const [caller, callee] = await Promise.all([
          prisma.user.findUnique({ where: { id: userId } }),
          prisma.user.findUnique({ where: { id: toUserId } }),
        ]);
        if (!caller || !callee) return ack({ error: 'That person no longer exists.' });

        const id = randomUUID();
        const room = `call-${id}`;
        const busy = userCall.has(toUserId);
        const offline = !isOnline(toUserId);
        await prisma.callLog.create({
          data: {
            room, type, callerId: userId, calleeId: toUserId,
            status: busy ? 'busy' : offline ? 'unavailable' : 'ringing',
            endedAt: busy || offline ? new Date() : null,
          },
        });
        if (busy) return ack({ error: `${callee.name} is on another call.`, code: 'busy' });
        if (offline) return ack({ error: `${callee.name} is offline right now.`, code: 'offline' });

        const call: ActiveCall = { id, room, type, callerId: userId, calleeId: toUserId, state: 'ringing' };
        call.timer = setTimeout(async () => {
          if (calls.get(id)?.state !== 'ringing') return;
          io.to(toUser(userId)).emit('call:missed', { callId: id });
          io.to(toUser(toUserId)).emit('call:missed', { callId: id });
          await finishCall(call, 'missed');
        }, config.ringTimeoutSec * 1000);
        calls.set(id, call);
        userCall.set(userId, id);
        userCall.set(toUserId, id);

        io.to(toUser(toUserId)).emit('call:incoming', { callId: id, type, from: toPublicUser(caller) });
        ack({ callId: id, room });
      } catch (err) {
        console.error('call:invite', err);
        ack({ error: 'Could not start the call.' });
      }
    });

    socket.on('call:accept', ({ callId }: { callId: string }, ack: Ack) => {
      const call = calls.get(callId);
      if (!call || call.calleeId !== userId || call.state !== 'ringing') return ack({ error: 'This call has ended.' });
      if (call.timer) clearTimeout(call.timer);
      call.state = 'active';
      call.answeredAt = new Date();
      prisma.callLog.update({ where: { room: call.room }, data: { answeredAt: call.answeredAt } }).catch(() => undefined);
      // Stop the ringing on the callee's other tabs/devices
      socket.to(toUser(userId)).emit('call:answered-elsewhere', { callId });
      io.to(toUser(call.callerId)).emit('call:accepted', { callId, room: call.room });
      ack({ room: call.room });
    });

    socket.on('call:reject', async ({ callId }: { callId: string }) => {
      const call = calls.get(callId);
      if (!call || call.calleeId !== userId || call.state !== 'ringing') return;
      io.to(toUser(call.callerId)).emit('call:rejected', { callId });
      socket.to(toUser(userId)).emit('call:answered-elsewhere', { callId });
      await finishCall(call, 'rejected');
    });

    socket.on('call:cancel', async ({ callId }: { callId: string }) => {
      const call = calls.get(callId);
      if (!call || call.callerId !== userId || call.state !== 'ringing') return;
      io.to(toUser(call.calleeId)).emit('call:cancelled', { callId });
      await finishCall(call, 'cancelled');
    });

    socket.on('call:end', async ({ callId }: { callId: string }) => {
      const call = calls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      if (call.state === 'ringing') {
        // Treat as cancel (caller) or reject (callee)
        const event = call.callerId === userId ? 'call:cancelled' : 'call:rejected';
        const other = call.callerId === userId ? call.calleeId : call.callerId;
        io.to(toUser(other)).emit(event, { callId });
        await finishCall(call, call.callerId === userId ? 'cancelled' : 'rejected');
        return;
      }
      await endActiveCall(call, userId, 'hangup');
    });

    socket.on('disconnect', async () => {
      const set = sockets.get(userId);
      set?.delete(socket.id);
      if (set && set.size === 0) {
        sockets.delete(userId);
        const lastSeen = new Date();
        await prisma.user.update({ where: { id: userId }, data: { lastSeen } }).catch(() => undefined);
        io.emit('presence', { userId, online: false, lastSeen });
        // Their last tab closed: end any call they were in
        const callId = userCall.get(userId);
        const call = callId ? calls.get(callId) : undefined;
        if (call) {
          if (call.state === 'active') await endActiveCall(call, userId, 'disconnected');
          else {
            const other = call.callerId === userId ? call.calleeId : call.callerId;
            io.to(toUser(other)).emit(call.callerId === userId ? 'call:cancelled' : 'call:rejected', { callId: call.id });
            await finishCall(call, call.callerId === userId ? 'cancelled' : 'missed');
          }
        }
      }
    });
  });
}
