import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

// Tests run from site/.
const fixturePath = resolve(process.cwd(), 'tests/fixtures/valid-lesson.yaml');

// Fresh, mutable copy of the valid fixture for each test.
export function rawFixture(): any {
  return parse(readFileSync(fixturePath, 'utf8'));
}

export const fixtureText = () => readFileSync(fixturePath, 'utf8');
