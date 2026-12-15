import { expect, test } from '@playwright/test';
import { LESSON, expectStep, hydrated, next, open } from './helpers';

test('home shows the course sections and links the ready lessons', async ({ page }) => {
  await open(page, '/');
  await expect(page.getByRole('heading', { level: 1, name: 'Design AWS systems the Well-Architected way.' })).toBeVisible();
  for (const name of ['Foundations', 'Reliability', 'Performance and cost']) {
    await expect(page.getByRole('heading', { level: 2, name })).toBeVisible();
  }
  // With no progress, Start opens the course's first lesson.
  await expect(page.getByRole('link', { name: 'Start: A request through AWS' })).toBeVisible();
  await expect(page.locator('a.stop[href="/lessons/request-through-aws/"]')).toBeVisible();
  await page.locator('a.stop[href="/lessons/az-failure/"]').click();
  await expect(page).toHaveURL(LESSON);
});

test('after some progress the home button continues the lesson', async ({ page }) => {
  await open(page, LESSON);
  for (let i = 0; i < 3; i++) await next(page);
  await expectStep(page, 'Step 4 of 7');
  await open(page, '/');
  const cta = page.getByRole('link', { name: 'Continue: Surviving an Availability Zone failure, step 4 of 7' });
  await expect(cta).toBeVisible();
  await expect(page.getByText('You are on step 4 of 7')).toBeVisible();
  await cta.click();
  await hydrated(page);
  await expectStep(page, 'Step 4 of 7');
});

test('the Fix it promise is no longer marked coming next', async ({ page }) => {
  await open(page, '/');
  await expect(page.getByText('Fix it the Well-Architected way')).toBeVisible();
  await expect(page.getByText('Coming next')).toHaveCount(0);
});

test('an unknown path still returns 404', async ({ page }) => {
  const res = await page.goto('/nope');
  expect(res?.status()).toBe(404);
});
