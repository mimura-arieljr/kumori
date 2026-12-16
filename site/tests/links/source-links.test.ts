import { resolve } from 'node:path';
import { expect, test } from 'vitest';
import { checkUrl, collectUrls, type LinkResult } from '../../src/lib/link-check';
import { loadLessons } from '../../src/lib/load-lessons';
import { loadServices } from '../../src/lib/services';

test('every source and service page still loads', async () => {
  const lessons = await loadLessons(resolve(process.cwd(), 'src/content/lessons'), resolve(process.cwd(), 'src/content/sources.yaml'));
  const services = await loadServices(resolve(process.cwd(), 'src/content/services.yaml'));
  const titles = new Map(lessons.flatMap((l) => l.sources.map((s) => [s.url, s.title] as const)));
  const broken: LinkResult[] = [];
  // One at a time, with a short pause, to be gentle on the docs site.
  for (const url of collectUrls(lessons, services)) {
    const r = await checkUrl(url, fetch, { title: titles.get(url) });
    if (!r.ok) broken.push(r);
    await new Promise((done) => setTimeout(done, 500));
  }
  expect(broken.map((b) => `${b.status} ${b.url}`)).toEqual([]);
});
