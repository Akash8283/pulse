/**
 * Wibe Chat integration. Both API keys stay on this server; the browser only ever gets
 * a per-user chat login and short-lived call tokens.
 */
import { WibeChatClient, WibeChatError, DEFAULT_CALL_SERVER_URL, type ChatUserLogin } from '@wibechat/core';
import { config } from './config.js';

const chatClient = new WibeChatClient({ apiKey: config.chatKey });
const callClient = new WibeChatClient({ apiKey: config.callKey });

export const CALL_SERVER_URL = DEFAULT_CALL_SERVER_URL;

/** Logins are stable, so cache them to stay well inside the 1,000 requests/hour limit */
const loginCache = new Map<string, ChatUserLogin>();

/** Create the user's Wibe Chat account. An account that already exists is fine. */
export async function ensureChatUser(email: string, fullName: string): Promise<void> {
  try {
    await chatClient.chat.createUser({ email, full_name: fullName });
  } catch (err) {
    if (err instanceof WibeChatError && err.status === 409) return;
    throw err;
  }
}

/** The login the user's own app needs to chat as them (their own key, never ours) */
export async function getChatLogin(email: string, fullName: string): Promise<ChatUserLogin> {
  const cached = loginCache.get(email);
  if (cached) return cached;
  let login: ChatUserLogin;
  try {
    login = await chatClient.chat.getUserLogin(email);
  } catch (err) {
    // The chat account may not exist yet (for example it failed at sign-up): create it and retry once
    await ensureChatUser(email, fullName);
    login = await chatClient.chat.getUserLogin(email);
  }
  loginCache.set(email, login);
  return login;
}

/** A call token for one person in one room. Identity comes from our own sign-in, never from the request. */
export async function createCallToken(room: string, identity: string, name: string): Promise<string> {
  return callClient.calls.createToken({ room, identity, name, ttl: 2 * 60 * 60 });
}

/** Hang up a participant on the call server (used when the other side ends the call) */
export async function removeFromRoom(room: string, identity: string): Promise<void> {
  try {
    await callClient.calls.removeParticipant(room, identity);
  } catch {
    // Not in the room any more: nothing to do
  }
}
