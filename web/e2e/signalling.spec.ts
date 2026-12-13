import { expect, test } from '@playwright/test';
import type { Socket } from 'socket.io-client';
import { API, auth, connect, emitAck, nextEvent, register, type TestUser } from './helpers';

type Invite = { callId?: string; room?: string; error?: string; code?: string };

test.describe('Call signalling (Socket.IO)', () => {
  let a: TestUser, b: TestUser, c: TestUser;
  let sa: Socket, sb: Socket, sc: Socket;

  test.beforeAll(async ({ request }) => {
    [a, b, c] = [await register(request, 'Caller A'), await register(request, 'Callee B'), await register(request, 'Third C')];
    [sa, sb, sc] = await Promise.all([connect(a), connect(b), connect(c)]);
  });
  test.afterAll(() => [sa, sb, sc].forEach((s) => s?.disconnect()));

  const history = async (request: import('@playwright/test').APIRequestContext, u: TestUser, other: TestUser) =>
    (await (await request.get(`${API}/api/calls/history?with=${other.id}`, { headers: auth(u) })).json()).calls as { status: string; duration: number | null; outgoing: boolean }[];

  test('a socket with a bad token is refused', async () => {
    await expect(connect({ ...a, token: 'bad' })).rejects.toBeTruthy();
  });

  test('cannot call yourself or use an unknown call type', async () => {
    expect((await emitAck<Invite>(sa, 'call:invite', { toUserId: a.id, type: 'audio' })).error).toBeTruthy();
    expect((await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'fax' })).error).toBeTruthy();
  });

  test('calling someone offline says so', async ({ request }) => {
    const offline = await register(request, 'Offline D');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: offline.id, type: 'audio' });
    expect(r.code).toBe('offline');
  });

  test('decline', async ({ request }) => {
    const incoming = nextEvent<{ callId: string }>(sb, 'call:incoming');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'audio' });
    expect(r.callId).toBeTruthy();
    expect((await incoming).callId).toBe(r.callId);
    const rejected = nextEvent(sa, 'call:rejected');
    sb.emit('call:reject', { callId: r.callId });
    await rejected;
    await expect.poll(async () => (await history(request, a, b))[0]?.status).toBe('rejected');
  });

  test('caller cancels while ringing', async ({ request }) => {
    const incoming = nextEvent(sb, 'call:incoming');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'video' });
    await incoming;
    const cancelled = nextEvent(sb, 'call:cancelled');
    sa.emit('call:cancel', { callId: r.callId });
    await cancelled;
    await expect.poll(async () => (await history(request, b, a))[0]?.status).toBe('cancelled');
  });

  test('accept, tokens, busy, hang up', async ({ request }) => {
    const incoming = nextEvent(sb, 'call:incoming');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'video' });
    await incoming;
    const accepted = nextEvent<{ room: string }>(sa, 'call:accepted');
    const acc = await emitAck<{ room?: string }>(sb, 'call:accept', { callId: r.callId });
    expect(acc.room).toBe(r.room);
    expect((await accepted).room).toBe(r.room);

    // Both people in the call get a token; an outsider does not
    for (const u of [a, b]) {
      const t = await request.post(`${API}/api/calls/token`, { headers: auth(u), data: { room: r.room } });
      expect(t.status(), `token for ${u.name}`).toBe(200);
      const body = await t.json();
      expect(body.token).toBeTruthy();
      expect(body.server_url).toMatch(/^wss:\/\//);
    }
    expect((await request.post(`${API}/api/calls/token`, { headers: auth(c), data: { room: r.room } })).status()).toBe(403);

    // A second accept, or accepting someone else's call, fails
    expect((await emitAck<{ error?: string }>(sc, 'call:accept', { callId: r.callId })).error).toBeTruthy();

    // Calling someone who is on a call: busy. Caller can't start a second call either.
    expect((await emitAck<Invite>(sc, 'call:invite', { toUserId: b.id, type: 'audio' })).code).toBe('busy');
    expect((await emitAck<Invite>(sa, 'call:invite', { toUserId: c.id, type: 'audio' })).error).toBeTruthy();

    await new Promise((res) => setTimeout(res, 2100));
    const ended = nextEvent(sb, 'call:ended');
    sa.emit('call:end', { callId: r.callId });
    await ended;
    await expect.poll(async () => (await history(request, a, b))[0]?.status).toBe('completed');
    const last = (await history(request, a, b))[0];
    expect(last.outgoing).toBe(true);
    expect(last.duration ?? 0).toBeGreaterThanOrEqual(2);
    expect((await history(request, b, a))[0].outgoing).toBe(false);
  });

  test('answering on one tab stops ringing on the other', async () => {
    const sb2 = await connect(b);
    try {
      const ringing2 = nextEvent(sb2, 'call:incoming');
      const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'audio' });
      await ringing2;
      const elsewhere = nextEvent(sb2, 'call:answered-elsewhere');
      await emitAck(sb, 'call:accept', { callId: r.callId });
      await elsewhere;
      const ended = nextEvent(sa, 'call:ended');
      sb.emit('call:end', { callId: r.callId });
      await ended;
    } finally {
      sb2.disconnect();
    }
  });

  test('if the other person closes their last tab, the call ends', async ({ request }) => {
    const d = await register(request, 'Dropper D');
    const sc2 = await connect(d);
    const incoming = nextEvent(sc2, 'call:incoming');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: d.id, type: 'audio' });
    await incoming;
    await emitAck(sc2, 'call:accept', { callId: r.callId });
    const ended = nextEvent(sa, 'call:ended', 20000);
    sc2.disconnect();
    await ended;
  });

  test('no answer for 30 s counts as missed', async ({ request }) => {
    test.setTimeout(70_000);
    const incoming = nextEvent(sb, 'call:incoming');
    const r = await emitAck<Invite>(sa, 'call:invite', { toUserId: b.id, type: 'audio' });
    await incoming;
    const missedA = nextEvent(sa, 'call:missed', 40000);
    const missedB = nextEvent(sb, 'call:missed', 40000);
    await Promise.all([missedA, missedB]);
    expect(r.callId).toBeTruthy();
    await expect.poll(async () => (await history(request, b, a))[0]?.status).toBe('missed');
  });
});
