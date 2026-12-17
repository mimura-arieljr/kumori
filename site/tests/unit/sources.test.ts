import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadSources, parseSources } from '../../src/lib/sources';
import { fixtureSources } from '../helpers';

function messageOf(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return (e as Error).message;
  }
  throw new Error('expected parseSources to throw');
}

describe('parseSources', () => {
  test('parses a map of id to record', () => {
    const sources = parseSources(fixtureSources());
    expect(Object.keys(sources)).toEqual(['src-a', 'src-wa']);
    expect(sources['src-a']).toEqual({ guide: 'Guide A', title: 'Source A', service: 'rds', url: 'https://docs.aws.amazon.com/example' });
  });

  test('requires a guide', () => {
    const raw = fixtureSources();
    delete raw['src-a'].guide;
    expect(messageOf(() => parseSources(raw))).toContain('sources.src-a.guide');
  });

  test('rejects a service that is not an icon name', () => {
    const raw = fixtureSources();
    raw['src-a'].service = 'kinesis';
    expect(messageOf(() => parseSources(raw))).toContain('sources.src-a.service');
  });

  test('rejects an em dash in a record', () => {
    const raw = fixtureSources();
    raw['src-a'].guide = `Guide ${String.fromCharCode(0x2014)} A`;
    expect(messageOf(() => parseSources(raw))).toContain('em dash in sources.src-a.guide');
  });

  test('rejects a blog source without an AWS blog guide', () => {
    const raw = fixtureSources();
    raw['src-a'] = { guide: 'Networking', title: 'A post', url: 'https://aws.amazon.com/blogs/networking-and-content-delivery/x/' };
    expect(messageOf(() => parseSources(raw))).toContain('source "src-a": an AWS blog source needs a guide starting "AWS blog"');
  });

  test('accepts a labelled blog source', () => {
    const raw = fixtureSources();
    raw['src-a'] = { guide: 'AWS blog: Networking & Content Delivery', title: 'A post', url: 'https://aws.amazon.com/blogs/networking-and-content-delivery/x/' };
    expect(parseSources(raw)['src-a'].guide).toBe('AWS blog: Networking & Content Delivery');
  });

  test('rejects a url outside aws.amazon.com', () => {
    const raw = fixtureSources();
    raw['src-a'].url = 'https://example.com/x';
    expect(messageOf(() => parseSources(raw))).toContain('source "src-a": url must be on aws.amazon.com or docs.aws.amazon.com');
  });
});

describe('loadSources', () => {
  test('rejects a duplicate id with the file name', async () => {
    const file = join(mkdtempSync(join(tmpdir(), 'kumori-sources-')), 'sources.yaml');
    const entry = 'src-a:\n  guide: G\n  title: T\n  url: https://docs.aws.amazon.com/a\n';
    writeFileSync(file, entry + entry);
    await expect(loadSources(file)).rejects.toThrow(/sources\.yaml/);
    await expect(loadSources(file)).rejects.toThrow(/src-a/);
  });

  test('the real sources.yaml loads', async () => {
    const sources = await loadSources(resolve(process.cwd(), 'src/content/sources.yaml'));
    expect(Object.keys(sources)).toHaveLength(71);
  });
});
