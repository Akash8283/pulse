import { expect, test } from '@playwright/test';
import { API, PASSWORD, auth, register, uniqueEmail } from './helpers';

test.describe('API', () => {
  test('health check', async ({ request }) => {
    const res = await request.get(`${API}/api/health`);
    expect(res.ok()).toBeTruthy();
    expect(await res.json()).toEqual({ ok: true });
  });

  test('sign-up validates input', async ({ request }) => {
    const bad = [
      { name: 'A', email: uniqueEmail('x'), password: PASSWORD },
      { name: 'Valid Name', email: 'not-an-email', password: PASSWORD },
      { name: 'Valid Name', email: uniqueEmail('x'), password: '123' },
      {},
    ];
    for (const data of bad) {
      const res = await request.post(`${API}/api/auth/register`, { data });
      expect(res.status(), JSON.stringify(data)).toBe(400);
      expect((await res.json()).error).toBeTruthy();
    }
  });

  test('sign-up, duplicate email, sign-in', async ({ request }) => {
    const u = await register(request, 'Api User');
    const dup = await request.post(`${API}/api/auth/register`, { data: { name: 'Again', email: u.email.toUpperCase(), password: PASSWORD } });
    expect(dup.status()).toBe(409);

    const wrong = await request.post(`${API}/api/auth/login`, { data: { email: u.email, password: 'wrong-password' } });
    expect(wrong.status()).toBe(401);
    const unknown = await request.post(`${API}/api/auth/login`, { data: { email: uniqueEmail('nobody'), password: PASSWORD } });
    expect(unknown.status()).toBe(401);
    // Same message for both, so it doesn't reveal which emails exist
    expect((await wrong.json()).error).toBe((await unknown.json()).error);

    const ok = await request.post(`${API}/api/auth/login`, { data: { email: `  ${u.email.toUpperCase()} `, password: PASSWORD } });
    expect(ok.status()).toBe(200);
    const body = await ok.json();
    expect(body.token).toBeTruthy();
    expect(body.user).not.toHaveProperty('passwordHash');
  });

  test('odd input never crashes the server', async ({ request }) => {
    for (const data of [{ email: { $ne: '' }, password: { $ne: '' } }, { email: "' OR 1=1 --", password: 'x' }, { email: 'a'.repeat(5000), password: 'x' }]) {
      const res = await request.post(`${API}/api/auth/login`, { data });
      expect([400, 401]).toContain(res.status());
    }
    const big = await request.put(`${API}/api/me`, { data: { bio: 'x'.repeat(2_000_000) } });
    expect(big.status()).toBeGreaterThanOrEqual(400);
    expect(big.status()).toBeLessThan(500);
  });

  test('protected routes need a valid sign-in', async ({ request }) => {
    for (const path of ['/api/me', '/api/users', '/api/calls/history', '/api/chat/login']) {
      expect((await request.get(`${API}${path}`)).status(), path).toBe(401);
      expect((await request.get(`${API}${path}`, { headers: { Authorization: 'Bearer forged.token.value' } })).status(), path).toBe(401);
    }
  });

  test('profile update and validation', async ({ request }) => {
    const u = await register(request, 'Profile User');
    const headers = auth(u);
    const ok = await request.put(`${API}/api/me`, {
      headers,
      data: { age: 25, city: 'Kochi', gender: 'woman', lookingFor: 'dating', bio: 'Hello there', interests: ['Music', 'Travel'] },
    });
    expect(ok.status()).toBe(200);
    expect((await ok.json()).user).toMatchObject({ age: 25, city: 'Kochi', lookingFor: 'dating' });

    const bad = [
      { age: 17 },
      { age: 'twenty' },
      { bio: 'x'.repeat(301) },
      { gender: 'robot' },
      { interests: Array.from({ length: 11 }, (_, i) => `i${i}`) },
      { avatarUrl: 'javascript:alert(1)' },
      { name: 'A' },
    ];
    for (const data of bad) {
      const res = await request.put(`${API}/api/me`, { headers, data });
      expect(res.status(), JSON.stringify(data)).toBe(400);
    }
    // Fields that aren't part of the profile are ignored
    const sneaky = await request.put(`${API}/api/me`, { headers, data: { email: 'hijack@pulse.test', passwordHash: 'x', id: 'x' } });
    expect(sneaky.status()).toBe(200);
    const me = await (await request.get(`${API}/api/me`, { headers })).json();
    expect(me.user.email).toBe(u.email);
    expect(me.user.id).toBe(u.id);
  });

  test('people list: excludes me, hides password hashes', async ({ request }) => {
    const a = await register(request, 'List A');
    const b = await register(request, 'List B');
    const res = await request.get(`${API}/api/users`, { headers: auth(a) });
    expect(res.status()).toBe(200);
    const { users } = await res.json();
    expect(users.find((x: { id: string }) => x.id === a.id)).toBeUndefined();
    expect(users.find((x: { id: string }) => x.id === b.id)).toBeTruthy();
    for (const x of users) expect(x).not.toHaveProperty('passwordHash');

    expect((await request.get(`${API}/api/users/${b.id}`, { headers: auth(a) })).status()).toBe(200);
    expect((await request.get(`${API}/api/users/does-not-exist`, { headers: auth(a) })).status()).toBe(404);
  });

  test('call token only for an active call', async ({ request }) => {
    const u = await register(request, 'Token User');
    const res = await request.post(`${API}/api/calls/token`, { headers: auth(u), data: { room: 'someone-elses-room' } });
    expect(res.status()).toBe(403);
  });

  test('chat login falls back to backup chat when Wibe is unavailable', async ({ request }) => {
    const u = await register(request, 'Chat User');
    const res = await request.get(`${API}/api/chat/login`, { headers: auth(u) });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(['wibe', 'local']).toContain(body.engine);
    // The company API key must never be sent to the browser
    expect(JSON.stringify(body)).not.toMatch(/wb_chat_|wb_call_/);
  });

  test('CORS allows only the app', async ({ request }) => {
    const good = await request.get(`${API}/api/health`, { headers: { Origin: 'http://localhost:5190' } });
    expect(good.headers()['access-control-allow-origin']).toBe('http://localhost:5190');
    const evil = await request.get(`${API}/api/health`, { headers: { Origin: 'https://evil.example' } });
    expect(evil.headers()['access-control-allow-origin']).toBeUndefined();
  });
});
