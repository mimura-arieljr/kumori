import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { ICON_NAMES } from '../../src/assets/aws-icons';

test('every ICON_NAME has an svg file', () => {
  for (const name of ICON_NAMES) {
    expect(existsSync(resolve(process.cwd(), `src/assets/aws-icons/${name}.svg`)), name).toBe(true);
  }
});

test('every svg file has an ICON_NAME', () => {
  const files = readdirSync(resolve(process.cwd(), 'src/assets/aws-icons')).filter((f) => f.endsWith('.svg'));
  expect(files.map((f) => f.replace(/\.svg$/, '')).sort()).toEqual([...ICON_NAMES].sort());
});
