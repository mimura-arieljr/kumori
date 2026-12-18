import { expect, test } from '@playwright/test';
import { LESSON, expectStep, hydrated, next, open, panel, breakIt } from './helpers';

// The parts of a Sources step that the scroll reveal animates.
const PARTS = '.rail-node, .rail-title, .src-cards > li, .rail-empty';
// The parts around the rail that reveal too.
const FRAME = '.sources-head > *, .lane-lesson > .eyebrow, .lane-break, .lane-break .lane-head, .lane-break .scenario';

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
  await expect(panel(page).locator('.sc-eyebrow')).toHaveText('Kill one server');
  await expect(panel(page).locator('.sc-status')).toHaveText(/^Break it · Step 1 of /);
  await expect(page.locator('[data-node="app1"]')).toHaveClass(/node--down/);
  await page.getByRole('button', { name: 'Rejoin main story' }).click();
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
  // 18 sources, some repeated and some only in scenarios; open each scenario to see all 18 URLs.
  const seen = new Map(await links());
  for (const row of await rail.locator('.scn-head').all()) {
    if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
    for (const [href, h] of await links()) seen.set(href, h);
  }
  expect(seen.size).toBe(18);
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
  // Scroll to the middle of the pinned range (lanes taller than the panel): it stays 24px from the top.
  await page.evaluate(() => {
    const lanes = document.querySelector('.lanes')!.getBoundingClientRect();
    const range = lanes.height - document.querySelector('.lane-break')!.getBoundingClientRect().height - 24;
    window.scrollTo(0, window.scrollY + lanes.top + range / 2);
  });
  await expect.poll(async () => Math.round((await panel.boundingBox())!.y)).toBe(24);
  // Once the panel is scrolled to its end, the wheel over it scrolls the page (no trap).
  await panel.evaluate((el) => el.scrollTo(0, el.scrollHeight));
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
    const bars = page.locator('.step-card .nav-btns');
    if (path === LESSON) {
      await expect(bars).toHaveCount(1);
      expect(last.y + last.height).toBeLessThanOrEqual((await bars.boundingBox())!.y);
    } else {
      await expect(bars).toHaveCount(0);
    }
  });
}

for (const label of ['Kill one server', 'Fail the database', 'App keeps a stale connection']) {
  test(`${label} ends with a Fix it step linking Well-Architected practices`, async ({ page }) => {
    await open(page, LESSON);
    await breakIt(page, label);
    const nextBtn = panel(page).locator('.nav-btns .next');
    while ((await nextBtn.textContent()) !== 'End of scenario') await next(page);
    await expect(panel(page).getByRole('heading', { name: 'Fix it the Well-Architected way' })).toBeVisible();
    const chips = panel(page).locator('.fix-chip');
    await expect(chips).toHaveCount(3);
    for (const href of await chips.evaluateAll((as) => as.map((a) => a.getAttribute('href')))) {
      expect(href).toContain('/wellarchitected/latest/framework/');
    }
  });
}

test('the rail draws itself when scrolled to', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await expect(page.locator('.lesson-sources')).toHaveClass(/reveal-ready/);
  const step = page.locator('.lane-lesson .rail-step').first();
  const look = () =>
    step.evaluate((el) => ({
      node: getComputedStyle(el.querySelector('.rail-node')!).opacity,
      card: getComputedStyle(el.querySelector('.src-cards > li')!).opacity,
      cardX: new DOMMatrix(getComputedStyle(el.querySelector('.src-cards > li')!).transform).m41,
      line: new DOMMatrix(getComputedStyle(el, '::before').transform).d,
    }));
  // Before: the number is hidden, the line is not drawn, and cards wait off to the right.
  expect(await look()).toEqual({ node: '0', card: '0', cardX: 28, line: 0 });
  await step.scrollIntoViewIfNeeded();
  await expect.poll(look, { timeout: 4000 }).toEqual({ node: '1', card: '1', cardX: 0, line: 1 });
});

test('the heading and the Break it card come in when scrolled to', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await expect(page.locator('.lesson-sources')).toHaveClass(/reveal-ready/);
  const look = () =>
    page.evaluate(() => {
      const op = (q: string) => getComputedStyle(document.querySelector(q)!).opacity;
      const lane = document.querySelector('.lane-break')!;
      return { title: op('.sources-head h2'), sub: op('.sources-head .sub'), label: op('.lane-lesson > .eyebrow'), card: op('.lane-break'), cardX: new DOMMatrix(getComputedStyle(lane).transform).m41, row: op('.lane-break .scenario') };
    });
  // Before: all waiting, the card off to the right.
  expect(await look()).toEqual({ title: '0', sub: '0', label: '0', card: '0', cardX: 28, row: '0' });
  await page.locator('.sources-head').scrollIntoViewIfNeeded();
  await expect.poll(look, { timeout: 4000 }).toEqual({ title: '1', sub: '1', label: '1', card: '1', cardX: 0, row: '1' });
});

test('reduced motion: sources are visible without scrolling', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  const card = page.locator('.lane-lesson .src-card').first();
  await expect(page.locator('.lesson-sources')).not.toHaveClass(/reveal-ready/);
  const step = card.locator('xpath=ancestor::li[contains(@class, "rail-step")]');
  expect(await step.locator(PARTS).evaluateAll((els) => els.every((e) => getComputedStyle(e).opacity === '1'))).toBe(true);
});

test('the jump glides and pulses the target', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await page.keyboard.press('ArrowRight');
  const start = await page.evaluate(() => window.scrollY);
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  await page.waitForTimeout(100);
  const mid = await page.evaluate(() => window.scrollY);
  const target = page.locator('#sources-main-normal-traffic');
  await expect(target).toHaveAttribute('data-arrived', '');
  await expect(target).toBeInViewport();
  const end = await page.evaluate(() => window.scrollY);
  expect(mid).toBeGreaterThan(start);
  expect(mid).toBeLessThan(end);
  expect(await target.locator(PARTS).evaluateAll((els) => Math.min(...els.map((e) => Number(getComputedStyle(e).opacity))))).toBe(1);
  await expect(target).toBeFocused();
});

test('reduced motion: the jump is instant', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await page.keyboard.press('ArrowRight');
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  const right = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.scrollY)).toBe(right);
  await expect(page.locator('#sources-main-normal-traffic')).toBeInViewport();
  await expect(page.locator('#sources-main-normal-traffic')).not.toHaveAttribute('data-arrived');
});

test('sources already on screen at load do not blink', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await page.locator('.lane-lesson .rail-step').first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(600);
  await page.reload();
  await hydrated(page);
  // Sample right after the reveal switches on: a step on screen must stay fully shown.
  const lowest = await page.evaluate(
    () =>
      new Promise<number>((done) => {
        let min = 1;
        const t0 = performance.now();
        const tick = () => {
          for (const el of document.querySelectorAll<HTMLElement>('.lane-lesson .rail-step')) {
            const r = el.getBoundingClientRect();
            if (r.bottom <= 0 || r.top >= innerHeight) continue;
            for (const part of el.querySelectorAll('.rail-node, .rail-title, .src-cards > li')) min = Math.min(min, Number(getComputedStyle(part).opacity));
            // A line that is already drawn must not redraw either.
            min = Math.min(min, new DOMMatrix(getComputedStyle(el, '::before').transform).d);
          }
          // Nor the heading, the lesson label or the Break it card.
          for (const el of document.querySelectorAll<HTMLElement>('.sources-head > *, .lane-lesson > .eyebrow, .lane-break')) {
            const r = el.getBoundingClientRect();
            if (r.bottom <= 0 || r.top >= innerHeight) continue;
            min = Math.min(min, Number(getComputedStyle(el).opacity));
          }
          if (performance.now() - t0 < 500) requestAnimationFrame(tick);
          else done(min);
        };
        tick();
      }),
  );
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect(lowest).toBe(1);
});

test('printing shows every source', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await expect(page.locator('.lesson-sources')).toHaveClass(/reveal-ready/);
  await page.emulateMedia({ media: 'print' });
  const hidden = await page.locator(`${PARTS}, ${FRAME}`).evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1' || getComputedStyle(e).transform !== 'none').length);
  expect(hidden).toBe(0);
});

test('after a jump into a reopened scenario, its cards are fully shown on arrival', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await page.keyboard.press('ArrowRight');
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  await expect(page.locator('#sources-main-normal-traffic')).toHaveAttribute('data-arrived', '');
  await page.evaluate(() => window.scrollTo(0, 0));
  await breakIt(page, 'Fail the database');
  const row = page.locator('.lane-break').getByRole('button', { name: /Fail the database/ });
  await row.click();
  await expect(row).toHaveAttribute('aria-expanded', 'false');
  await panel(page).getByRole('link', { name: /Sources for this step/ }).click();
  const target = page.locator('.lane-break li[aria-current="step"]');
  await expect(target).toHaveAttribute('data-arrived', '');
  const lowest = await target.locator(PARTS).evaluateAll((els) => Math.min(...els.map((e) => Number(getComputedStyle(e).opacity))));
  expect(lowest).toBe(1);
});

test('the Break it lane never scrolls sideways while cards slide in', async ({ page }) => {
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 720 });
    await open(page, LESSON);
    const lane = page.locator('.lane-break');
    for (const row of await lane.locator('.scn-head').all()) {
      if ((await row.getAttribute('aria-expanded')) !== 'true') await row.click();
      // A sideways swipe over the lane must not move it.
      const box = (await lane.boundingBox())!;
      await page.mouse.move(box.x + box.width / 2, box.y + 60);
      await page.mouse.wheel(200, 0);
      await page.waitForTimeout(100);
      expect(await lane.evaluate((el) => el.scrollLeft), `${width}px`).toBe(0);
    }
  }
});

test('turning on reduced motion with the page open stops the reveal motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await open(page, LESSON);
  await expect(page.locator('.lesson-sources')).toHaveClass(/reveal-ready/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const step = page.locator('.lane-lesson .rail-step').nth(1);
  await step.scrollIntoViewIfNeeded();
  await expect(step).toHaveAttribute('data-revealed', 'scroll');
  const moving = await step.evaluate((el) =>
    [el.querySelector('.rail-node')!, el.querySelector('.src-cards > li')!].some((p) => {
      const cs = getComputedStyle(p);
      return cs.transitionDuration.split(',').some((d) => parseFloat(d) > 0) || cs.animationName !== 'none';
    }),
  );
  expect(moving).toBe(false);
});
