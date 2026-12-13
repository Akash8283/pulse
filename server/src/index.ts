import { createServer } from 'node:http';
import { createHmac, timingSafeEqual } from 'node:crypto';
import express from 'express';
import cors from 'cors';
import { config } from './config.js';
import { router } from './routes.js';
import { localChatRouter } from './localChat.js';
import { setupRealtime } from './realtime.js';
import { prisma } from './db.js';

const app = express();
app.use(cors({ origin: config.clientOrigins, credentials: true }));

/**
 * Wibe Chat webhook (call.ended etc.). Signed with HMAC-SHA256 over "<t>.<raw body>".
 * Needs the raw body, so it is registered before the JSON parser.
 */
app.post('/api/webhooks/wibechat', express.raw({ type: '*/*' }), async (req, res) => {
  const raw = (req.body as Buffer).toString('utf8');
  if (config.webhookSecret) {
    const header = String(req.headers['x-wibechat-signature'] ?? '');
    const parts = Object.fromEntries(header.split(',').map((p) => p.split('=') as [string, string]));
    const expected = createHmac('sha256', config.webhookSecret).update(`${parts.t}.${raw}`).digest('hex');
    const fresh = Math.abs(Date.now() / 1000 - Number(parts.t)) < 300;
    const valid =
      fresh && parts.v1 && parts.v1.length === expected.length && timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
    if (!valid) return res.status(401).end();
  }
  try {
    const event = JSON.parse(raw);
    if (event.type === 'call.ended' && event.data?.room) {
      // The call server's own measure of the call length is the most accurate one
      await prisma.callLog
        .update({ where: { room: event.data.room }, data: { duration: Math.round(event.data.duration_seconds ?? 0) } })
        .catch(() => undefined);
    }
  } catch {
    // Ignore malformed bodies
  }
  res.status(200).end();
});

app.use('/api/local-chat', express.json({ limit: '5mb' }), localChatRouter);
app.use(express.json({ limit: '1mb' }));
app.get('/api/health', (_req, res) => res.json({ ok: true }));
app.use('/api', router);

const server = createServer(app);
setupRealtime(server);
server.listen(config.port, () => console.log(`Pulse server on http://localhost:${config.port}`));
