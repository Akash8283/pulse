import { expect, test, type Page } from '@playwright/test';
import { register, signInAs } from './helpers';

/** Real calls through Wibe Chat between two browsers with a fake camera and mic */
test.describe('Calls in the browser', () => {
  test.setTimeout(120_000);

  async function setup(browser: import('@playwright/test').Browser, page: Page, request: import('@playwright/test').APIRequestContext) {
    const a = await register(request, 'Call Caller');
    const b = await register(request, 'Call Callee');
    const ctx = await browser.newContext({ permissions: ['camera', 'microphone'], viewport: { width: 1280, height: 800 } });
    const pageB = await ctx.newPage();
    await signInAs(pageB, b);
    await signInAs(page, a);
    await page.goto(`/chat/${b.id}`);
    return { a, b, ctx, pageB };
  }

  test('video call: ring, accept, both see video, hang up, shows in chat', async ({ browser, page, request }) => {
    const { ctx, pageB } = await setup(browser, page, request);
    await page.getByRole('button', { name: 'Video call' }).click();
    await pageB.getByRole('button', { name: 'Accept' }).click();

    await expect(page.getByText(/Video call · \d+:\d\d/)).toBeVisible({ timeout: 30000 });
    await expect(pageB.getByText(/Video call · \d+:\d\d/)).toBeVisible({ timeout: 30000 });
    // Each side sees at least its own camera playing
    for (const p of [page, pageB]) {
      await expect
        .poll(() => p.evaluate(() => [...document.querySelectorAll('video')].some((v) => v.readyState >= 2 && v.videoWidth > 0)), { timeout: 30000 })
        .toBe(true);
    }
    await page.getByRole('button', { name: 'End', exact: true }).click();
    await expect(pageB.getByRole('button', { name: 'End', exact: true })).toBeHidden({ timeout: 15000 });
    await expect(page.getByText('Outgoing video call')).toBeVisible({ timeout: 15000 });
    await ctx.close();
  });

  test('voice call: turning the camera on switches to video', async ({ browser, page, request }) => {
    const { ctx, pageB } = await setup(browser, page, request);
    await page.getByRole('button', { name: 'Voice call' }).click();
    await pageB.getByRole('button', { name: 'Accept' }).click();
    await expect(page.getByText(/Voice call · \d+:\d\d/)).toBeVisible({ timeout: 30000 });

    await page.getByRole('button', { name: 'Camera', exact: true }).click();
    await expect(page.getByText(/Video call · \d+:\d\d/)).toBeVisible({ timeout: 20000 });
    // The other person sees it switch too
    await expect(pageB.getByText(/Video call · \d+:\d\d/)).toBeVisible({ timeout: 20000 });
    await pageB.getByRole('button', { name: 'End', exact: true }).click();
    await expect(page.getByRole('button', { name: 'End', exact: true })).toBeHidden({ timeout: 15000 });
    await ctx.close();
  });

  test('declined call shows in both chats', async ({ browser, page, request }) => {
    const { a, ctx, pageB } = await setup(browser, page, request);
    await page.getByRole('button', { name: 'Voice call' }).click();
    await pageB.getByRole('button', { name: 'Decline' }).click();
    await expect(page.getByText(/Voice call · Declined/)).toBeVisible({ timeout: 15000 });
    await pageB.goto(`/chat/${a.id}`);
    await expect(pageB.getByText('Missed voice call')).toBeVisible({ timeout: 15000 });
    await ctx.close();
  });
});
