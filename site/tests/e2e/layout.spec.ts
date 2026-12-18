import { expect, test, type Page } from '@playwright/test';
import { LESSON, breakIt, open, panel } from './helpers';
import { e2eLessons } from './lessons';

const LESSONS = e2eLessons();

// Elements whose text must fit inside their box.
const BOXES = '.status-item, .badge, .pill, .tl button, .step-card *, .stop h3, .btn, .break-btn, .cn-item, .nums li, .src-card, .rail-title, .scn-head, .fix-row, .fix-chip';
// Icon buttons have no text; their tooltips are checked against the viewport instead.

async function overflowing(page: Page) {
  return page.evaluate((sel) => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      // Screen-reader-only text is clipped to 1px on purpose; change labels end in an ellipsis on purpose.
      if (el.offsetParent === null || el.classList.contains('sr-only') || el.classList.contains('sc-label')) continue;
      if (el.scrollWidth > el.clientWidth + 1) bad.push(`${el.className || el.tagName}: ${el.textContent?.slice(0, 40)}`);
    }
    // A change is one row: the status never wraps under the label.
    for (const li of document.querySelectorAll<HTMLElement>('.sc-changes li')) {
      const label = li.querySelector('.sc-label')!.getBoundingClientRect();
      const status = li.querySelector('.sc-change-status')!.getBoundingClientRect();
      if (li.getBoundingClientRect().height > 37 || status.top >= label.bottom || status.left < label.right) {
        bad.push(`change row wraps: ${li.textContent?.slice(0, 40)}`);
      }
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
      // A dot is meant to sit on its tile's corner, like a notification dot.
      if (!b.classList.contains('badge--dot')) for (const t of tiles) if (hit(r, t.r)) bad.push(`badge "${b.textContent}" covers ${t.id}`);
      for (const l of document.querySelectorAll('.node:not(.node--hidden) .node-label')) {
        if (hit(r, rect(l))) bad.push(`badge "${b.textContent}" covers label ${l.textContent}`);
      }
    });
    return bad;
  });
}

for (const theme of ['light', 'dark'] as const) {
  test(`at 1280 x 720 the menu and tooltips stay on screen, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ colorScheme: theme });
    await open(page, LESSON);
    const inView = async (sel: string) => {
      const b = (await page.locator(sel).first().boundingBox())!;
      expect(b.x, sel).toBeGreaterThanOrEqual(0);
      expect(b.y, sel).toBeGreaterThanOrEqual(0);
      expect(b.x + b.width, sel).toBeLessThanOrEqual(1280);
      expect(b.y + b.height, sel).toBeLessThanOrEqual(720);
    };
    for (const label of ['Replay', 'Pause']) {
      await page.getByRole('button', { name: label }).hover();
      const tip = page.getByRole('button', { name: label }).locator('.icon-tip');
      await expect(tip).toHaveCSS('opacity', '1');
      const b = (await tip.boundingBox())!;
      expect(b.x + b.width).toBeLessThanOrEqual(1280);
      expect(b.y).toBeGreaterThanOrEqual(0);
    }
    await page.getByRole('button', { name: /^Break it/ }).click();
    await inView('[role="menu"]');
    expect(await overflowing(page)).toEqual([]);
  });
}

for (const [width, height] of [[360, 800], [390, 900], [768, 900], [1280, 900], [1280, 720], [1600, 900], [2560, 900]] as const) {
  for (const theme of ['light', 'dark'] as const) {
    test(`no overflow or crowding at ${width}x${height}, ${theme}`, async ({ page }) => {
      // Every step of every lesson and scenario: slower than the default 30 s.
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height });
      // Motion on: the metric flash class is only added when animating.
      await page.emulateMedia({ colorScheme: theme });
      await open(page, '/');
      expect(await overflowing(page)).toEqual([]);
      for (const lesson of LESSONS) {
        await open(page, `/lessons/${lesson.slug}/`);
        for (let s = 1; s <= lesson.steps; s++) {
          // Let the badge pop-in finish so boxes are measured where they settle.
          await page.waitForTimeout(450);
          expect(await overflowing(page), `${lesson.slug} step ${s}`).toEqual([]);
          expect(await crowded(page), `${lesson.slug} step ${s}`).toEqual([]);
          await page.keyboard.press('ArrowRight');
        }
        // Walk every scenario step: badges sit mostly on the steps before Fix it.
        for (const label of lesson.scenarios) {
          await breakIt(page, label);
          const nextBtn = panel(page).locator('.nav-btns .next');
          for (let s = 1; ; s++) {
            await page.waitForTimeout(450);
            expect(await overflowing(page), `${lesson.slug} ${label} step ${s}`).toEqual([]);
            expect(await crowded(page), `${lesson.slug} ${label} step ${s}`).toEqual([]);
            if ((await nextBtn.textContent()) === 'End of scenario') break;
            await nextBtn.click();
          }
          // The last step is Fix it, with the longest text in the panel.
          await expect(panel(page).locator('.fix-row')).toHaveCount(3);
          await page.getByRole('button', { name: 'Rejoin main story' }).click();
        }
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

  test('closing the Break it sheet returns focus to the button', async ({ page }) => {
    await open(page, LESSON);
    const button = page.getByRole('button', { name: /^Break it/ });
    await button.tap();
    const sheet = page.getByRole('dialog', { name: 'Break it' });
    await sheet.getByRole('button', { name: 'Close' }).tap();
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
    await button.tap();
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(button).toBeFocused();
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
    await expect(panel(page).locator('.sc-eyebrow')).toHaveText('Fail the database');
    await expect(panel(page).locator('.sc-status')).toHaveText(/^Break it · Step 1 of /);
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

  test('the diagram fits the box, with no sideways scroll', async ({ page }) => {
    await open(page, LESSON);
    const canvas = (await page.locator('.canvas').boundingBox())!;
    const stage = (await page.locator('.stage-box').boundingBox())!;
    expect(canvas.width).toBeLessThanOrEqual(stage.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });

  test('badges are dots at fit and full text after zooming in', async ({ page }) => {
    await open(page, LESSON);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(450);
    expect(await page.locator('.badge--dot').count()).toBeGreaterThan(0);
    expect(await page.locator('.badge:not(.badge--dot)').count()).toBe(0);
    expect(await crowded(page)).toEqual([]);
    // The zoom buttons must not hide a badge.
    const ctl = (await page.locator('.zoom-ctl').boundingBox())!;
    for (const b of await page.locator('.badge').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
      const overlap = Math.min(b.right, ctl.x + ctl.width) > Math.max(b.left, ctl.x) && Math.min(b.bottom, ctl.y + ctl.height) > Math.max(b.top, ctl.y);
      expect(overlap).toBe(false);
    }
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    await page.waitForTimeout(450);
    expect(await page.locator('.badge--dot').count()).toBe(0);
    await expect(page.locator('[data-badge="app1"]')).toHaveText('failed 2 checks');
    expect(await crowded(page)).toEqual([]);
    expect(await overflowing(page)).toEqual([]);
  });

  test('tapping a part opens its sheet at fit and when zoomed in', async ({ page }) => {
    await open(page, LESSON);
    await page.locator('[data-node="app1"]').tap();
    await expect(page.getByRole('dialog', { name: /App 1/ })).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).tap();
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    // App 1 is outside the centre view at 2.25x; App 3 is inside it.
    await page.locator('[data-node="app3"]').tap();
    await expect(page.getByRole('dialog', { name: /App 3/ })).toBeVisible();
  });

  test('rotating while zoomed keeps badges inside the box', async ({ page }) => {
    await open(page, LESSON);
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowRight');
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    await page.getByRole('button', { name: 'Zoom in' }).tap();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(450);
    const stage = (await page.locator('.stage-box').boundingBox())!;
    const canvas = (await page.locator('.canvas').boundingBox())!;
    // Badges past the zoomed window are clipped by the canvas; every visible one sits inside the box.
    const boxes = await page.locator('.badge').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
    const visible = boxes.filter((b) => b.right > canvas.x && b.left < canvas.x + canvas.width && b.bottom > canvas.y && b.top < canvas.y + canvas.height);
    expect(visible.length).toBeGreaterThan(0);
    for (const b of visible) {
      expect(b.top).toBeGreaterThanOrEqual(stage.y - 1);
      expect(b.bottom).toBeLessThanOrEqual(stage.y + stage.height + 1);
    }
  });
});

test('Fix it phase labels meet 4.5:1 contrast in both themes', async ({ page }) => {
  const lesson = LESSONS.find((l) => l.scenarios.length)!;
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await open(page, `/lessons/${lesson.slug}/`);
    await breakIt(page, lesson.scenarios[0]);
    const nextBtn = panel(page).locator('.nav-btns .next');
    while ((await nextBtn.textContent()) !== 'End of scenario') await nextBtn.click();
    const ratio = await page.locator('.fix-row .eyebrow').first().evaluate((el) => {
      const rgb = (c: string) => c.match(/\d+(\.\d+)?/g)!.slice(0, 3).map(Number);
      const lum = ([r, g, b]: number[]) => {
        const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
      };
      let bg: Element | null = el;
      while (bg && getComputedStyle(bg).backgroundColor.match(/rgba\(.*, 0\)$|transparent/)) bg = bg.parentElement;
      const [a, b] = [lum(rgb(getComputedStyle(el).color)), lum(rgb(getComputedStyle(bg!).backgroundColor))];
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(ratio, theme).toBeGreaterThanOrEqual(4.5);
  }
});
