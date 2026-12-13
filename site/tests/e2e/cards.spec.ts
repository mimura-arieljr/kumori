import { expect, test } from '@playwright/test';
import { LESSON, open } from './helpers';

for (const [w, h] of [
  [1280, 720],
  [1280, 900],
  [1600, 1000],
]) {
  test(`three cards share one height at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    await open(page, LESSON);
    for (let s = 1; s <= 7; s++) {
      const hs = await page
        .locator('.lesson-nav, .lesson-main, .step-panel')
        .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      expect(hs.length).toBe(3);
      expect(new Set(hs).size, `step ${s}: ${hs}`).toBe(1);
      await expect(
        page.getByRole('region', { name: 'Step' }).getByRole('button', { name: /^Next|Lesson complete/ }),
      ).toBeInViewport();
      await page.keyboard.press('ArrowRight');
    }
  });
}

test('a long step scrolls inside the panel, not the page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page, LESSON);
  for (let s = 1; s < 7; s++) await page.keyboard.press('ArrowRight');
  const scroll = page.locator('.panel-scroll');
  expect(await scroll.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  expect(
    await page.evaluate(() => document.querySelector('.lesson-app')!.getBoundingClientRect().bottom <= innerHeight + 1),
  ).toBe(true);
});
