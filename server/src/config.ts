import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  jwtSecret: required('JWT_SECRET'),
  chatKey: required('WIBECHAT_CHAT_API_KEY'),
  callKey: required('WIBECHAT_CALL_API_KEY'),
  webhookSecret: process.env.WIBECHAT_WEBHOOK_SECRET ?? '',
  clientOrigins: (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173').split(',').map((s) => s.trim()),
  /** Seconds an unanswered call keeps ringing before it counts as missed */
  ringTimeoutSec: 30,
};
