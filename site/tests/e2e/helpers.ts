import { expect, type Page } from '@playwright/test';

export const LESSON = '/lessons/az-failure/';

// - Pages are server-rendered, so text shows before React attaches handlers.
// - Astro removes an island's `ssr` attribute once it has hydrated.
export async function hydrated(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

export async function open(page: Page, path: string) {
  await page.goto(path);
  await hydrated(page);
}

export const panel = (page: Page) => page.getByRole('region', { name: 'Step' });
export const next = (page: Page) => panel(page).getByRole('button', { name: /^Next/ }).click();
export const expectStep = (page: Page, text: string) => expect(panel(page).getByText(text, { exact: true })).toBeVisible();

// Opens Break it and picks a scenario (a menu on desktop, a sheet on phones).
export async function breakIt(page: Page, label: string) {
  await page.getByRole('button', { name: /^Break it/ }).click();
  const choice = page.getByRole('menuitem', { name: new RegExp(label) }).or(page.getByRole('dialog', { name: 'Break it' }).getByRole('button', { name: new RegExp(label) }));
  await choice.click();
}
