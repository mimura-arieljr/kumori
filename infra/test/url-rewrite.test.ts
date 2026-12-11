import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// CloudFront Functions have no exports; load the file and pull out `handler`.
const code = readFileSync(join(__dirname, '..', 'functions', 'url-rewrite.js'), 'utf8');
const handler = new Function(`${code}; return handler;`)() as (e: unknown) => Promise<{ uri: string }>;
const rewrite = async (uri: string) => (await handler({ request: { uri } })).uri;

test('root maps to /index.html', async () => {
  expect(await rewrite('/')).toBe('/index.html');
});

test('trailing slash maps to that folder index.html', async () => {
  expect(await rewrite('/lessons/az-failure/')).toBe('/lessons/az-failure/index.html');
});

test('no trailing slash and no extension maps to that folder index.html', async () => {
  expect(await rewrite('/lessons/az-failure')).toBe('/lessons/az-failure/index.html');
});

test('files with an extension are unchanged', async () => {
  expect(await rewrite('/_astro/app.js')).toBe('/_astro/app.js');
  expect(await rewrite('/favicon.svg')).toBe('/favicon.svg');
});
