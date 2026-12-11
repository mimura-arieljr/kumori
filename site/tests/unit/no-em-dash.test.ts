import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

const EM_DASH = String.fromCharCode(0x2014);

// Writing rule: no em dashes in any committed file (lockfiles and binary assets aside).
test('no committed file contains an em dash', () => {
  const root = resolve(process.cwd(), '..');
  const files = execSync('git ls-files', { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter((f) => f && !f.endsWith('package-lock.json') && !/\.(png|ico|svg)$/.test(f));
  const offenders = files.filter((f) => readFileSync(resolve(root, f), 'utf8').includes(EM_DASH));
  expect(offenders).toEqual([]);
});
