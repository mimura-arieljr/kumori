import { expect, test, type Page } from '@playwright/test';
import { LESSON, open } from './helpers';

// Elements whose text must fit inside their box.
const BOXES = '.status-item, .badge, .pill, .tl button, .step-panel *, .stop h3, .btn';

async function overflowing(page: Page) {
  return page.evaluate((sel) => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      if (el.offsetParent === null) continue;
      if (el.scrollWidth > el.clientWidth + 1) bad.push(`${el.className || el.tagName}: ${el.textContent?.slice(0, 40)}`);
    }
    // The page itself must not scroll sideways (the diagram scrolls inside its own box).
    if (document.documentElement.scrollWidth > window.innerWidth + 1) bad.push('page scrolls sideways');
    return bad;
  }, BOXES);
}

// Text must not touch a box's border, and badges must not cover each other or a node.
async function crowded(page: Page) {
  return page.evaluate(() => {
    const bad: string[] = [];
    // Status items: text must not touch the divider on its left (phones have no dividers).
    for (const m of document.querySelectorAll<HTMLElement>('.status-item')) {
      const cs = getComputedStyle(m);
      if (parseFloat(cs.borderLeftWidth) > 0 && parseFloat(cs.paddingLeft) < 8) bad.push(`status padding: ${m.textContent}`);
    }
    const rect = (el: Element) => el.getBoundingClientRect();
    const hit = (a: DOMRect, b: DOMRect) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
    const badges = [...document.querySelectorAll('.badge')];
    const tiles = [...document.querySelectorAll('.node:not(.node--hidden)')].map((n) => ({
      id: n.getAttribute('data-node'),
      r: rect(n.querySelector('.halo')!),
    }));
    badges.forEach((b, i) => {
      const r = rect(b);
      badges.slice(i + 1).forEach((o) => {
        if (hit(r, rect(o))) bad.push(`badges overlap: ${b.textContent} / ${o.textContent}`);
      });
      for (const t of tiles) if (hit(r, t.r)) bad.push(`badge "${b.textContent}" covers ${t.id}`);
      for (const l of document.querySelectorAll('.node:not(.node--hidden) .node-label')) {
        if (hit(r, rect(l))) bad.push(`badge "${b.textContent}" covers label ${l.textContent}`);
      }
    });
    return bad;
  });
}

const STEPS = 7;

for (const width of [390, 768, 1280, 1600, 2560]) {
  for (const theme of ['light', 'dark'] as const) {
    test(`no overflow or crowding at ${width}px, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      // Motion on: the metric flash class is only added when animating.
      await page.emulateMedia({ colorScheme: theme });
      await open(page, '/');
      expect(await overflowing(page)).toEqual([]);
      await open(page, LESSON);
      for (let s = 1; s <= STEPS; s++) {
        // Let the badge pop-in finish so boxes are measured where they settle.
        await page.waitForTimeout(450);
        expect(await overflowing(page), `step ${s}`).toEqual([]);
        expect(await crowded(page), `step ${s}`).toEqual([]);
        await page.keyboard.press('ArrowRight');
      }
    });
  }
}

for (const width of [768, 1280, 1600, 2560]) {
  test(`tooltips stay inside the stage at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, LESSON);
    const stage = (await page.locator('.stage-box').boundingBox())!;
    for (const node of await page.locator('.node:not(.node--hidden)').all()) {
      await node.hover();
      const tip = (await page.getByRole('tooltip').boundingBox())!;
      const id = await node.getAttribute('data-node');
      expect(tip.x, id!).toBeGreaterThanOrEqual(stage.x);
      expect(tip.y, id!).toBeGreaterThanOrEqual(stage.y);
      expect(tip.x + tip.width, id!).toBeLessThanOrEqual(stage.x + stage.width);
      expect(tip.y + tip.height, id!).toBeLessThanOrEqual(stage.y + stage.height);
    }
  });
}

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Back and Next sit in a bar at the bottom of the screen', async ({ page }) => {
    await open(page, LESSON);
    const next = page.getByRole('region', { name: 'Step' }).getByRole('button', { name: /^Next/ });
    await expect(next).toBeInViewport();
    const box = await next.boundingBox();
    expect(box!.y + box!.height).toBeGreaterThan(844 - 70);
  });

  test('Break it opens a floating sheet and picking starts the scenario', async ({ page }) => {
    await open(page, LESSON);
    await page.getByRole('button', { name: /^Break it/ }).tap();
    const sheet = page.getByRole('dialog', { name: 'Break it' });
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(8);
    expect(Math.abs(box.x - (390 - (box.x + box.width)))).toBeLessThanOrEqual(1);
    await sheet.getByRole('button', { name: /Fail the database/ }).tap();
    await expect(sheet).toBeHidden();
    await expect(page.getByText('Break it: Fail the database')).toBeVisible();
  });

  test('tapping a node opens its info as a floating sheet at the bottom', async ({ page }) => {
    await open(page, LESSON);
    await page.locator('[data-node="alb"]').tap();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const box = (await dialog.boundingBox())!;
    // Floats with equal side margins, near the bottom of the screen.
    const gapL = box.x;
    const gapR = 390 - (box.x + box.width);
    expect(gapL).toBeGreaterThanOrEqual(8);
    expect(gapL).toBeLessThanOrEqual(12);
    expect(Math.abs(gapL - gapR)).toBeLessThanOrEqual(1);
    expect(844 - (box.y + box.height)).toBeLessThanOrEqual(12);
  });
});
