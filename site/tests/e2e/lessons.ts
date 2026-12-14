import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

// Every lesson file, read straight from YAML (the schema imports icon files Playwright cannot load).
export function e2eLessons(): { slug: string; steps: number; scenarios: string[] }[] {
  const dir = resolve(process.cwd(), 'src/content/lessons');
  return readdirSync(dir)
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => {
      const raw = parse(readFileSync(resolve(dir, f), 'utf8'));
      return { slug: raw.slug, steps: raw.steps.length, scenarios: (raw.scenarios ?? []).map((s: { label: string }) => s.label) };
    });
}
