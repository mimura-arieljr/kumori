import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';
import { GENERAL_ICONS, ICON_NAMES } from '../../src/assets/aws-icons';
import { CATEGORIES, SERVICE_KEYS, loadServices, parseServices } from '../../src/lib/services';

const file = resolve(process.cwd(), 'src/content/services.yaml');

function entry(extra: Record<string, unknown> = {}) {
  return { name: 'X', kind: 'Y', what: 'Z.', url: 'https://docs.aws.amazon.com/x', lastChecked: '2026-12-12', ...extra };
}
// Icon services need a category; general icons, region and availability-zone do not.
function allEntries() {
  return Object.fromEntries(
    SERVICE_KEYS.map((k) => [k, entry((ICON_NAMES as readonly string[]).includes(k) && !(GENERAL_ICONS as readonly string[]).includes(k) ? { category: 'compute' } : {})]),
  );
}

describe('services glossary', () => {
  test('the real file has every key, each AWS entry with an AWS docs url', async () => {
    const services = await loadServices(file);
    expect(Object.keys(services).sort()).toEqual([...SERVICE_KEYS].sort());
    for (const k of SERVICE_KEYS) {
      if ((GENERAL_ICONS as readonly string[]).includes(k)) continue;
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

  test('an icon service without a category fails', () => {
    const raw = allEntries();
    delete (raw.rds as Record<string, unknown>).category;
    expect(() => parseServices(raw)).toThrow('services.rds: category is required');
  });

  test('a general icon needs no url or category', () => {
    const raw: Record<string, unknown> = allEntries();
    raw['office-building'] = { name: 'Outside company', kind: 'Not part of AWS', what: 'Z.', lastChecked: '2026-12-16' };
    const services = parseServices(raw);
    expect(services['office-building'].url).toBeUndefined();
    expect(services['office-building'].category).toBeUndefined();
  });

  test('users needs no category', () => {
    expect(parseServices(allEntries()).users.category).toBeUndefined();
  });

  test('an unknown category fails', () => {
    const raw = allEntries();
    (raw.rds as Record<string, unknown>).category = 'storage-ish';
    expect(() => parseServices(raw)).toThrow('services.rds.category');
  });

  test('the real file gives each service its AWS icon category', async () => {
    const services = await loadServices(file);
    expect([services.route53.category, services.alb.category, services.ec2.category, services['auto-scaling'].category, services.rds.category]).toEqual([
      'networking',
      'networking',
      'compute',
      'compute',
      'database',
    ]);
  });

  test('the Part 3 services sit in their AWS icon categories', async () => {
    const services = await loadServices(file);
    expect(services.sqs.category).toBe('app-integration');
    expect(services.cloudfront.category).toBe('networking');
    expect(services['cloudfront-functions'].category).toBe('networking');
    expect(services.lambda.category).toBe('compute');
  });

  test('the Part 5 services sit in their AWS icon categories', async () => {
    const services = await loadServices(file);
    expect(services.cloudwatch.category).toBe('management');
  });

  test('every category has a colour in the Sources rail', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/components/player/sources-by-step.css'), 'utf8');
    for (const c of CATEGORIES) {
      expect(css, c).toContain(`--cat-${c}:`);
      expect(css, c).toContain(`[data-cat='${c}']`);
    }
  });
});
