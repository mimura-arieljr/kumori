import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { stringify } from 'yaml';
import { loadLessons } from '../../src/lib/load-lessons';
import { rawFixture } from '../helpers';

function dirWith(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), 'kumori-lessons-'));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

const lessonText = (slug: string) => stringify({ ...rawFixture(), slug });

describe('loadLessons', () => {
  test('loads every .yaml file and returns lessons sorted by slug', async () => {
    const dir = dirWith({ 'zeta.yaml': lessonText('zeta'), 'alpha.yaml': lessonText('alpha') });
    const lessons = await loadLessons(dir);
    expect(lessons.map((l) => l.slug)).toEqual(['alpha', 'zeta']);
  });

  test("throws when a file's slug does not match its file name", async () => {
    const dir = dirWith({ 'alpha.yaml': lessonText('beta') });
    await expect(loadLessons(dir)).rejects.toThrow(/alpha\.yaml/);
  });

  test('throws with the file name when a lesson is invalid', async () => {
    const raw = { ...rawFixture(), slug: 'broken', closing: '' };
    const dir = dirWith({ 'broken.yaml': stringify(raw) });
    await expect(loadLessons(dir)).rejects.toThrow(/broken\.yaml/);
  });

  test('ignores non-yaml files', async () => {
    const dir = dirWith({ 'alpha.yaml': lessonText('alpha'), 'notes.md': '# hi' });
    expect(await loadLessons(dir)).toHaveLength(1);
  });
});
