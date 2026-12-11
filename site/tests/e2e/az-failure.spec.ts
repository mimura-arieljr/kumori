import { expect, test } from '@playwright/test';

const LESSON = '/lessons/az-failure/';
type Page = import('@playwright/test').Page;
const next = (page: Page) => page.getByRole('button', { name: 'Next' }).click();

// - The page is server-rendered, so text is visible before React attaches handlers.
// - Astro removes the island's `ssr` attribute once it has hydrated.
async function openLesson(page: Page, reload = false) {
  if (reload) await page.reload();
  else await page.goto(LESSON);
  await page.locator('astro-island:not([ssr])').waitFor();
}

test('lesson list links to the lesson', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Surviving an Availability Zone failure/ }).click();
  await expect(page).toHaveURL(LESSON);
  await page.locator('astro-island:not([ssr])').waitFor();
  await expect(page.getByText('Step 1 of 7')).toBeVisible();
});

test('steps through the main story and shows the closing prompt', async ({ page }) => {
  await openLesson(page);
  for (let i = 0; i < 6; i++) await next(page);
  await expect(page.getByText('Step 7 of 7')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What would you change?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toBeDisabled();
});

test('break it: kill a server, then return to the same main step', async ({ page }) => {
  await openLesson(page);
  await next(page);
  await next(page);
  await expect(page.getByText('Step 3 of 7')).toBeVisible();
  await page.getByRole('button', { name: 'Kill one server' }).click();
  await expect(page.getByText('Break it: Kill one server')).toBeVisible();
  await expect(page.locator('[data-node="app1"]')).toHaveClass(/node--down/);
  await page.getByRole('button', { name: 'Back to the main story' }).click();
  await expect(page.getByText('Step 3 of 7')).toBeVisible();
});

test('reload resumes where the user left off', async ({ page }) => {
  await openLesson(page);
  await next(page);
  await next(page);
  await expect(page.getByText('Step 3 of 7')).toBeVisible();
  await openLesson(page, true);
  await expect(page.getByText('Step 3 of 7')).toBeVisible();
});

test('arrow keys move through steps', async ({ page }) => {
  await openLesson(page);
  await expect(page.getByText('Step 1 of 7')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Step 2 of 7')).toBeVisible();
});

test.describe('mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the step panel sits below the diagram', async ({ page }) => {
    await openLesson(page);
    const diagram = await page.locator('svg.diagram').boundingBox();
    const panel = await page.locator('.step-panel').boundingBox();
    expect(diagram && panel).toBeTruthy();
    expect(panel!.y).toBeGreaterThanOrEqual(diagram!.y + diagram!.height);
  });
});
