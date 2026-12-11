import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { SERVICE_KEYS, loadServices, parseServices } from '../../src/lib/services';

const file = resolve(process.cwd(), 'src/content/services.yaml');

function entry(extra: Record<string, unknown> = {}) {
  return { name: 'X', kind: 'Y', what: 'Z.', url: 'https://docs.aws.amazon.com/x', lastChecked: '2026-12-12', ...extra };
}
function allEntries() {
  return Object.fromEntries(SERVICE_KEYS.map((k) => [k, entry()]));
}

describe('services glossary', () => {
  test('the real file has every key, each AWS entry with an AWS docs url', async () => {
    const services = await loadServices(file);
    expect(Object.keys(services).sort()).toEqual([...SERVICE_KEYS].sort());
    for (const k of SERVICE_KEYS) {
      if (k === 'users') continue;
      expect(services[k].url, k).toMatch(/^https:\/\/docs\.aws\.amazon\.com\//);
    }
    expect(services.users.url).toBeUndefined();
  });

  test('an AWS entry without a url fails', () => {
    const raw = allEntries();
    delete (raw.alb as Record<string, unknown>).url;
    expect(() => parseServices(raw)).toThrow('services.alb: url is required');
  });

  test('a missing key fails', () => {
    const raw = allEntries();
    delete raw.rds;
    expect(() => parseServices(raw)).toThrow('rds');
  });

  test('an em dash fails', () => {
    const raw = allEntries();
    raw.ec2 = entry({ what: `A server ${String.fromCharCode(0x2014)} virtual.` });
    expect(() => parseServices(raw)).toThrow('em dash in services.ec2.what');
  });
});
