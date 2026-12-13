import { expect, type APIRequestContext, type Page } from '@playwright/test';
import { io, type Socket } from 'socket.io-client';
import { API } from '../playwright.config';

export { API };
const TOKEN_KEY = 'pulse.token';
export const PASSWORD = 'E2e-Strong-Pass-91!';
let n = 0;
export const uniqueEmail = (tag: string) => `e2e.${tag}.${Date.now()}.${n++}@pulse.test`;

export type TestUser = { id: string; name: string; email: string; token: string };

export async function register(request: APIRequestContext, name: string): Promise<TestUser> {
  const email = uniqueEmail(name.toLowerCase().replace(/\W/g, ''));
  const res = await request.post(`${API}/api/auth/register`, { data: { name, email, password: PASSWORD } });
  expect(res.status(), await res.text()).toBe(201);
  const body = await res.json();
  return { id: body.user.id, name, email, token: body.token };
}

export const auth = (u: TestUser) => ({ Authorization: `Bearer ${u.token}` });

export function connect(u: TestUser): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const s = io(API, { auth: { token: u.token }, transports: ['websocket'], forceNew: true });
    s.once('connect', () => resolve(s));
    s.once('connect_error', reject);
  });
}

export const emitAck = <T = Record<string, unknown>>(s: Socket, event: string, data: unknown) =>
  new Promise<T>((resolve) => s.emit(event, data, resolve));

export const nextEvent = <T = Record<string, unknown>>(s: Socket, event: string, ms = 8000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timed out waiting for ${event}`)), ms);
    s.once(event, (d: T) => {
      clearTimeout(t);
      resolve(d);
    });
  });

/** Sign a test user in through the UI by putting their token in storage */
export async function signInAs(page: Page, u: TestUser) {
  await page.goto('/login');
  await page.evaluate(([k, t]) => localStorage.setItem(k, t), [TOKEN_KEY, u.token]);
  await page.goto('/');
}
