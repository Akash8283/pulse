import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, register, signInAs, uniqueEmail } from './helpers';

/** Uncaught page errors fail the test */
function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test.describe('Website', () => {
  test('signed-out visitors go to sign-in; sign-up leads to setup, then Discover', async ({ page }) => {
    const errors = watchErrors(page);
    await page.goto('/chats');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByRole('link', { name: /create an account/i }).click();
    await expect(page).toHaveURL(/\/register$/);
    await page.getByLabel('Name').fill('Ui Signup');
    await page.getByLabel('Email').fill(uniqueEmail('signup'));
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/setup$/, { timeout: 15000 });
    await page.getByRole('button', { name: 'Skip for now' }).click();
    await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible();
    expect(errors).toEqual([]);
  });

  test('sign-in: wrong password message, show/hide password, success', async ({ page, request }) => {
    const u = await register(request, 'Ui Login');
    await page.goto('/login');
    await page.getByLabel('Email').fill(u.email);
    const pw = page.getByLabel('Password', { exact: true });
    await pw.fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Wrong email or password.')).toBeVisible();

    await expect(pw).toHaveAttribute('type', 'password');
    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(pw).toHaveAttribute('type', 'text');
    await page.getByRole('button', { name: 'Hide password' }).click();
    await expect(pw).toHaveAttribute('type', 'password');

    await pw.fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible();
  });

  test('layout fits the screen: sidebar on PC, bottom tabs on phone', async ({ page, request }, info) => {
    await signInAs(page, await register(request, 'Ui Layout'));
    await expect(page.getByRole('heading', { name: 'Discover' })).toBeVisible();
    const sidebar = page.locator('aside');
    const bottomTabs = page.locator('nav.md\\:hidden');
    if (info.project.name === 'phone') {
      await expect(sidebar).toBeHidden();
      await expect(bottomTabs).toBeVisible();
    } else {
      await expect(sidebar).toBeVisible();
      await expect(bottomTabs).toBeHidden();
    }
    // Nothing spills off the side of the screen
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('light/dark switch is remembered', async ({ page, request }) => {
    await signInAs(page, await register(request, 'Ui Theme'));
    await page.goto('/me');
    const html = page.locator('html');
    const startLight = (await html.getAttribute('class'))?.includes('light') ?? false;
    await page.getByRole('button', { name: startLight ? 'Dark mode' : 'Light mode' }).first().click();
    await expect(html).toHaveClass(startLight ? /^(?!.*light)/ : /light/);
    const surface = () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ink-950').trim());
    const chosen = await surface();
    expect(chosen).toBe(startLight ? '13 12 11' : '248 245 240');
    await page.reload();
    await expect(html).toHaveClass(startLight ? /^(?!.*light)/ : /light/);
    expect(await surface()).toBe(chosen);
  });

  test('profile can be edited and saved', async ({ page, request }) => {
    await signInAs(page, await register(request, 'Ui Profile'));
    await page.goto('/me');
    await page.getByLabel('City').fill('Kochi');
    await page.getByLabel('Age').fill('26');
    await page.getByRole('button', { name: 'Dating' }).click();
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile saved.')).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('City')).toHaveValue('Kochi');
  });

  test('Discover shows people and the Online filter works', async ({ browser, page, request }) => {
    const me = await register(request, 'Viewer');
    const other = await register(request, `Zed${Date.now() % 100000}`);
    // Bring "other" online in a second browser
    const ctx = await browser.newContext();
    const otherPage = await ctx.newPage();
    await signInAs(otherPage, other);
    await signInAs(page, me);
    await expect(page.getByText(other.name).first()).toBeVisible();
    await page.getByRole('button', { name: /^Online/ }).click();
    await expect(page.getByText(other.name).first()).toBeVisible();
    await ctx.close();
  });

  test('chat: a message arrives live in the other browser', async ({ browser, page, request }) => {
    const errors = watchErrors(page);
    const a = await register(request, 'Ui Sender');
    const b = await register(request, 'Ui Receiver');
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pageB = await ctx.newPage();
    await signInAs(pageB, b);
    await pageB.goto(`/chat/${a.id}`);

    await signInAs(page, a);
    await page.goto(`/chat/${b.id}`);
    const text = `Hello from the test ${Date.now()}`;
    await page.getByLabel('Message').fill(text);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText(text)).toBeVisible();
    await expect(pageB.getByText(text)).toBeVisible({ timeout: 15000 });
    expect(errors).toEqual([]);
    await ctx.close();
  });
});
