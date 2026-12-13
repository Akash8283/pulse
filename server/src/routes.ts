import { Router, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma, toPublicUser } from './db.js';
import { requireAuth, signToken, type AuthedRequest } from './auth.js';
import { ensureChatUser, getChatLogin, createCallToken, CALL_SERVER_URL } from './wibe.js';
import { callForRoom, isOnline } from './realtime.js';

export const router = Router();

const withPresence = <T extends { id: string }>(user: T) => ({ ...user, online: isOnline(user.id) });

function fail(res: Response, status: number, error: string) {
  res.status(status).json({ error });
}

// ---------- Auth ----------

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email: z.string().trim().toLowerCase().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
});

router.post('/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, parsed.error.issues[0].message);
  const { name, email, password } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) return fail(res, 409, 'An account with this email already exists.');

  // Create the chat account now so the user can chat straight away. If Wibe Chat is
  // briefly unavailable, sign-up still works: /chat/login creates the account later.
  // Never let a slow chat service hold up sign-up: give it 5 seconds at most.
  await Promise.race([
    ensureChatUser(email, name),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timed out')), 5000)),
  ]).catch((err) => console.warn('Wibe createUser deferred:', err.message));
  const user = await prisma.user.create({ data: { name, email, passwordHash: await bcrypt.hash(password, 10) } });
  res.status(201).json({ token: signToken(user.id), user: withPresence(toPublicUser(user)) });
});

const loginSchema = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

router.post('/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, 'Enter your email and password.');
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return fail(res, 401, 'Wrong email or password.');
  }
  res.json({ token: signToken(user.id), user: withPresence(toPublicUser(user)) });
});

// ---------- Profile ----------

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return fail(res, 401, 'Please sign in again.');
  res.json({ user: withPresence(toPublicUser(user)) });
});

const profileSchema = z.object({
  name: z.string().trim().min(2).max(60).optional(),
  bio: z.string().trim().max(300).optional(),
  age: z.number().int().min(18, 'You must be 18 or older').max(100).nullable().optional(),
  gender: z.enum(['woman', 'man', 'non-binary', 'other']).nullable().optional(),
  lookingFor: z.enum(['friends', 'dating', 'chat', 'networking']).nullable().optional(),
  city: z.string().trim().max(60).optional(),
  interests: z.array(z.string().trim().min(1).max(24)).max(10).optional(),
  // Small square photo, resized in the browser before upload
  avatarUrl: z
    .string()
    .max(400_000, 'Photo is too large')
    .refine((v) => v.startsWith('data:image/') || v.startsWith('https://'), 'Invalid photo')
    .nullable()
    .optional(),
});

router.put('/me', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) return fail(res, 400, parsed.error.issues[0].message);
  const user = await prisma.user.update({ where: { id: req.userId }, data: parsed.data });
  res.json({ user: withPresence(toPublicUser(user)) });
});

// ---------- People ----------

router.get('/users', requireAuth, async (req: AuthedRequest, res) => {
  const users = await prisma.user.findMany({ where: { id: { not: req.userId } }, orderBy: { lastSeen: 'desc' } });
  const list = users.map((u) => withPresence(toPublicUser(u)));
  // Online people first
  list.sort((a, b) => Number(b.online) - Number(a.online));
  res.json({ users: list });
});

router.get('/users/:id', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
  if (!user) return fail(res, 404, 'Not found.');
  res.json({ user: withPresence(toPublicUser(user)) });
});

// ---------- Wibe Chat ----------

/**
 * Which chat the app should use, and the login for it.
 * - "wibe": the user's own Wibe Chat login for the SDK in the browser (never our API key)
 * - "local": the backup chat, while Wibe Chat's chat service is unavailable
 * CHAT_ENGINE=wibe|local forces one; the default "auto" prefers Wibe Chat.
 */
let wibeDownUntil = 0;

/**
 * Make sure everyone has a Wibe Chat account, so a chat can be opened with someone who
 * signed up (or last signed in) while Wibe Chat was down. Runs once per server start,
 * after Wibe Chat first answers; retried on a later sign-in if any account failed.
 */
let chatUsersSynced: Promise<void> | null = null;
function syncChatUsers(): void {
  if (chatUsersSynced) return;
  chatUsersSynced = (async () => {
    const users = await prisma.user.findMany({ select: { email: true, name: true } });
    let failed = 0;
    for (const u of users) {
      await ensureChatUser(u.email, u.name).catch((err) => {
        failed++;
        console.warn(`Wibe createUser failed for ${u.email}:`, err.message);
      });
    }
    if (failed) chatUsersSynced = null;
  })().catch((err) => {
    console.warn('Wibe chat user sync failed:', err.message);
    chatUsersSynced = null;
  });
}

router.get('/chat/login', requireAuth, async (req: AuthedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return fail(res, 401, 'Please sign in again.');
  const mode = process.env.CHAT_ENGINE ?? 'auto';
  if (mode === 'local' || (mode === 'auto' && Date.now() < wibeDownUntil)) return res.json({ engine: 'local' });
  try {
    const login = await getChatLogin(user.email, user.name);
    syncChatUsers();
    res.json({ engine: 'wibe', email: login.email, api_key: login.api_key });
  } catch (err) {
    console.warn('Wibe Chat unavailable, using backup chat:', (err as Error).message);
    if (mode === 'wibe') return fail(res, 502, 'Chat service is not reachable right now.');
    // Don't ask Wibe again for a few minutes, so every user lands on the same chat
    wibeDownUntil = Date.now() + 5 * 60 * 1000;
    res.json({ engine: 'local' });
  }
});

/** A call token, only for someone who is part of that call (accepted or calling) */
router.post('/calls/token', requireAuth, async (req: AuthedRequest, res) => {
  const room = String(req.body?.room ?? '');
  const call = callForRoom(room, req.userId!);
  if (!call || call.state !== 'active') return fail(res, 403, 'This call is not active.');
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return fail(res, 401, 'Please sign in again.');
  try {
    const token = await createCallToken(room, user.email, user.name);
    res.json({ token, server_url: CALL_SERVER_URL });
  } catch (err) {
    console.error('Wibe createToken failed', err);
    fail(res, 502, 'Calling service is not reachable right now.');
  }
});

router.get('/calls/history', requireAuth, async (req: AuthedRequest, res) => {
  // Optional ?with=<userId>: only calls with that one person (for the chat thread)
  const other = typeof req.query.with === 'string' ? req.query.with : null;
  const me = req.userId!;
  const logs = await prisma.callLog.findMany({
    where: other
      ? { OR: [{ callerId: me, calleeId: other }, { callerId: other, calleeId: me }], NOT: { status: 'ringing' } }
      : { OR: [{ callerId: me }, { calleeId: me }], NOT: { status: 'ringing' } },
    include: { caller: true, callee: true },
    orderBy: { startedAt: 'desc' },
    take: 100,
  });
  res.json({
    calls: logs.map((l) => {
      const outgoing = l.callerId === req.userId;
      return {
        id: l.id,
        type: l.type,
        status: l.status,
        outgoing,
        startedAt: l.startedAt,
        duration: l.duration,
        other: withPresence(toPublicUser(outgoing ? l.callee : l.caller)),
      };
    }),
  });
});
