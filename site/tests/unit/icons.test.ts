import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { ICON_NAMES } from '../../src/assets/aws-icons';

test('every ICON_NAME has an svg file', () => {
  for (const name of ICON_NAMES) {
    expect(existsSync(resolve(process.cwd(), `src/assets/aws-icons/${name}.svg`)), name).toBe(true);
  }
});
