import { expect, test } from '@playwright/test';
import { LESSON, expectStep, hydrated, next, open, panel, breakIt } from './helpers';

test('steps through the main story and shows the closing prompt', async ({ page }) => {
  await open(page, LESSON);
  for (let i = 0; i < 6; i++) await next(page);
  await expectStep(page, 'Step 7 of 7');
  await expect(page.getByRole('heading', { name: 'What would you change?' })).toBeVisible();
  await expect(panel(page).getByRole('button', { name: 'Lesson complete' })).toBeDisabled();
});

test('break it: kill a server, then return to the same main step', async ({ page }) => {
  await open(page, LESSON);
  await next(page);
  await next(page);
  await expectStep(page, 'Step 3 of 7');
  await breakIt(page, 'Kill one server');
  await expect(page.getByText('Break it: Kill one server')).toBeVisible();
  await expect(page.locator('[data-node="app1"]')).toHaveClass(/node--down/);
  await page.getByRole('button', { name: 'Back to the main story' }).click();
  await expectStep(page, 'Step 3 of 7');
});

test('reload resumes where the user left off', async ({ page }) => {
  await open(page, LESSON);
  await next(page);
  await next(page);
  await expectStep(page, 'Step 3 of 7');
  await page.reload();
  await hydrated(page);
  await expectStep(page, 'Step 3 of 7');
});

test('arrow keys move through steps', async ({ page }) => {
  await open(page, LESSON);
  await expectStep(page, 'Step 1 of 7');
  await page.keyboard.press('ArrowRight');
  await expectStep(page, 'Step 2 of 7');
});

test('clicking a diagram part opens its info; Esc closes it', async ({ page }) => {
  await open(page, LESSON);
  await page.locator('[data-node="app1"]').click();
  const dialog = page.getByRole('dialog', { name: 'App 1' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('link', { name: /Read about it in the AWS docs/ })).toHaveAttribute('target', '_blank');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page.locator('[data-node="app1"]')).toBeFocused();
});

test('request dots move along highlighted paths', async ({ page }) => {
  await open(page, LESSON);
  await next(page);
  await expect(page.locator('.packet').first()).toBeAttached();
});

test('reduced motion: no request dots', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, LESSON);
  await next(page);
  await expectStep(page, 'Step 2 of 7');
  await expect(page.locator('.packet')).toHaveCount(0);
});

test.describe('theme', () => {
  test('the switch sets dark mode and it survives a reload', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await open(page, LESSON);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: 'Switch to dark mode' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('a first visit follows the system setting', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(LESSON);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });
});

test('the Break it menu opens upward, works with keys and fits on screen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, LESSON);
  const button = page.getByRole('button', { name: /^Break it/ });
  await button.click();
  const menu = page.getByRole('menu');
  await expect(menu).toBeVisible();
  const box = (await menu.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(1280);
  await page.keyboard.press('ArrowRight');
  await expectStep(page, 'Step 1 of 7');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

test('Sources by step: every source listed, current step follows the player', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, LESSON);
  const rail = page.getByRole('region', { name: 'Sources' });
  const links = () => rail.getByRole('link').evaluateAll((as) => as.map((a) => [a.getAttribute('href'), a.getBoundingClientRect().height] as const));
  // 10 sources, some repeated and some only in scenarios; open each scenario to see all 10 URLs.
  const seen = new Map(await links());
  for (const row of await rail.locator('.scn-head').all()) {
    if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
    for (const [href, h] of await links()) seen.set(href, h);
  }
  expect(seen.size).toBe(10);
  for (const h of seen.values()) expect(h).toBeGreaterThanOrEqual(44);
  const current = rail.locator('li[aria-current="step"] .rail-title');
  await expect(current).toHaveCount(1);
  await expect(current).toContainText('The setup');
  await page.keyboard.press('ArrowRight');
  await expect(current).toContainText('Normal traffic');
});

test('Sources on desktop: two lanes, a sticky Break it panel', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 });
  await open(page, LESSON);
  const lesson = (await page.locator('.lane-lesson').boundingBox())!;
  const panel = page.locator('.lane-break');
  expect((await panel.boundingBox())!.x).toBeGreaterThan(lesson.x + lesson.width);
  // Scroll 300px into the lesson lane: the panel stays pinned 24px from the top.
  await page.evaluate(() => window.scrollTo(0, window.scrollY + document.querySelector('.lane-lesson')!.getBoundingClientRect().top + 300));
  await expect.poll(async () => Math.round((await panel.boundingBox())!.y)).toBe(24);
  // The wheel over the panel still scrolls the page.
  const before = await page.evaluate(() => window.scrollY);
  const box = (await panel.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 40);
  await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
});

test('on a short screen the panel fits the screen and scrolls itself', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 520 });
  await open(page, LESSON);
  await page.evaluate(() => window.scrollTo(0, window.scrollY + document.querySelector('.lane-lesson')!.getBoundingClientRect().top + 300));
  const m = await page.locator('.lane-break').evaluate((el) => ({ bottom: el.getBoundingClientRect().bottom, sh: el.scrollHeight, ch: el.clientHeight }));
  expect(m.sh).toBeGreaterThan(m.ch);
  expect(m.bottom).toBeLessThanOrEqual(520);
});

test('below 1100px the lanes stack and the panel scrolls with the page', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 520 });
  await open(page, LESSON);
  const lesson = (await page.locator('.lane-lesson').boundingBox())!;
  const panel = page.locator('.lane-break');
  expect((await panel.boundingBox())!.y).toBeGreaterThan(lesson.y + lesson.height);
  const m = await panel.evaluate((el) => ({ pos: getComputedStyle(el).position, sh: el.scrollHeight, ch: el.clientHeight }));
  expect(m.pos).toBe('static');
  expect(m.sh).toBe(m.ch);
});

test('Sources accordion: keyboard toggles, one open, and it opens the scenario being played', async ({ page }) => {
  await open(page, LESSON);
  const row = (name: string) => page.locator('.lane-break').getByRole('button', { name: new RegExp(name) });
  await expect(row('Kill one server')).toHaveAttribute('aria-expanded', 'true');
  await row('Fail the database').focus();
  await page.keyboard.press('Enter');
  await expect(row('Fail the database')).toHaveAttribute('aria-expanded', 'true');
  await expect(row('Kill one server')).toHaveAttribute('aria-expanded', 'false');
  await page.keyboard.press('Space');
  await expect(row('Fail the database')).toHaveAttribute('aria-expanded', 'false');
  await expectStep(page, 'Step 1 of 7');
  await breakIt(page, 'App keeps a stale connection');
  await expect(row('App keeps a stale connection')).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.lane-break li[aria-current="step"]')).toContainText('Failover done');
});

test('the jump link in a scenario reopens its closed panel and scrolls there', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, LESSON);
  await breakIt(page, 'Fail the database');
  const row = page.locator('.lane-break').getByRole('button', { name: /Fail the database/ });
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  await expect(row).toHaveAttribute('aria-expanded', 'true');
  const target = page.locator('.lane-break li[aria-current="step"]');
  await expect(target).toBeInViewport();
});

test('the panel jump link scrolls to the current step in the Sources rail', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, LESSON);
  await page.keyboard.press('ArrowRight');
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  await expect(page).toHaveURL(/#sources-main-normal-traffic$/);
  await expect(page.locator('#sources-main-normal-traffic')).toBeInViewport();
  const link = (await panel(page).getByRole('link', { name: /Sources for this step/ }).boundingBox())!;
  expect(link.height).toBeGreaterThanOrEqual(44);
});

for (const path of ['/', LESSON]) {
  test(`footer on ${path}: owner and the AWS docs month, above the phone bar`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, path);
    const foot = page.locator('footer.site-foot');
    await expect(foot).toContainText(`© ${new Date().getUTCFullYear()} Chock Mimura`);
    await expect(foot).toContainText(/Built from AWS documentation as of \w+ \d{4}\./);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = (await foot.locator('p').last().boundingBox())!;
    const bars = page.locator('.step-panel .nav-btns');
    if (path === LESSON) {
      await expect(bars).toHaveCount(1);
      expect(last.y + last.height).toBeLessThanOrEqual((await bars.boundingBox())!.y);
    } else {
      await expect(bars).toHaveCount(0);
    }
  });
}
