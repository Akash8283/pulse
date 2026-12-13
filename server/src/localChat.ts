/**
 * Backup chat, stored in our own Postgres and delivered over our Socket.IO connection.
 * The app switches to it automatically while Wibe Chat's chat service is unavailable,
 * so messaging never goes down. Same features the app uses from Wibe: 1-to-1 messages,
 * history with paging, unread counts, read receipts, typing and photo/file sharing.
 */
import { Router } from 'express';
import { z } from 'zod';
import type { Message } from '@prisma/client';
import { prisma } from './db.js';
import { requireAuth, type AuthedRequest } from './auth.js';
import { emitToUser } from './realtime.js';

export const localChatRouter = Router();
localChatRouter.use(requireAuth);

function toDto(m: Message) {
  return {
    id: m.id,
    senderId: m.senderId,
    receiverId: m.receiverId,
    content: m.content,
    attachment: m.attachmentUrl ? { url: m.attachmentUrl, name: m.attachmentName ?? 'file', type: m.attachmentType ?? '' } : null,
    createdAt: m.createdAt,
    readAt: m.readAt,
  };
}

const between = (a: string, b: string) => ({
  OR: [
    { senderId: a, receiverId: b },
    { senderId: b, receiverId: a },
  ],
});

/** Inbox: newest message and unread count per person */
localChatRouter.get('/conversations', async (req: AuthedRequest, res) => {
  const me = req.userId!;
  const latest = await prisma.$queryRaw<{ id: number }[]>`
    SELECT DISTINCT ON (partner) id FROM (
      SELECT id, "createdAt", CASE WHEN "senderId" = ${me} THEN "receiverId" ELSE "senderId" END AS partner
      FROM "Message" WHERE "senderId" = ${me} OR "receiverId" = ${me}
    ) t ORDER BY partner, id DESC`;
  const [messages, unread] = await Promise.all([
    prisma.message.findMany({ where: { id: { in: latest.map((l) => l.id) } }, orderBy: { id: 'desc' } }),
    prisma.message.groupBy({ by: ['senderId'], where: { receiverId: me, readAt: null }, _count: true }),
  ]);
  const unreadBy = new Map(unread.map((u) => [u.senderId, u._count]));
  res.json({
    conversations: messages.map((m) => {
      const partnerId = m.senderId === me ? m.receiverId : m.senderId;
      return { partnerId, last: toDto(m), unread: unreadBy.get(partnerId) ?? 0 };
    }),
  });
});

/** History with one person, oldest first; `before` pages backwards */
localChatRouter.get('/messages', async (req: AuthedRequest, res) => {
  const other = String(req.query.with ?? '');
  const before = req.query.before ? Number(req.query.before) : undefined;
  const limit = Math.min(Number(req.query.limit ?? 40), 100);
  const rows = await prisma.message.findMany({
    where: { ...between(req.userId!, other), ...(before ? { id: { lt: before } } : {}) },
    orderBy: { id: 'desc' },
    take: limit + 1,
  });
  res.json({ messages: rows.slice(0, limit).reverse().map(toDto), hasMore: rows.length > limit });
});

const sendSchema = z
  .object({
    to: z.string().min(1),
    content: z.string().trim().max(4000).default(''),
    attachment: z
      .object({
        // Photos and small files travel as data URLs (up to about 3 MB)
        url: z.string().startsWith('data:').max(4_200_000, 'Files up to 3 MB in backup chat.'),
        name: z.string().max(200),
        type: z.string().max(100),
      })
      .optional(),
  })
  .refine((v) => v.content.length > 0 || v.attachment, 'Message is empty.');

localChatRouter.post('/messages', async (req: AuthedRequest, res) => {
  const parsed = sendSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0].message });
  const { to, content, attachment } = parsed.data;
  if (to === req.userId) return res.status(400).json({ error: "You can't message yourself." });
  if (!(await prisma.user.findUnique({ where: { id: to }, select: { id: true } }))) {
    return res.status(404).json({ error: 'That person no longer exists.' });
  }
  const message = await prisma.message.create({
    data: {
      senderId: req.userId!,
      receiverId: to,
      content,
      attachmentUrl: attachment?.url,
      attachmentName: attachment?.name,
      attachmentType: attachment?.type,
    },
  });
  const dto = toDto(message);
  emitToUser(to, 'chat:message', dto);
  emitToUser(req.userId!, 'chat:message', dto); // the sender's other tabs
  res.status(201).json({ message: dto });
});

/** Mark everything from one person as read, and tell them (read ticks) */
localChatRouter.post('/read', async (req: AuthedRequest, res) => {
  const other = String(req.body?.with ?? '');
  const unread = await prisma.message.findMany({
    where: { senderId: other, receiverId: req.userId!, readAt: null },
    select: { id: true },
  });
  if (unread.length) {
    const readAt = new Date();
    const ids = unread.map((m) => m.id);
    await prisma.message.updateMany({ where: { id: { in: ids } }, data: { readAt } });
    emitToUser(other, 'chat:read', { by: req.userId, ids, readAt });
    emitToUser(req.userId!, 'chat:read', { by: req.userId, ids, readAt });
  }
  res.status(204).end();
});
