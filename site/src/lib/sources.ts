import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { parse } from 'yaml';
import { z } from 'zod';
import { ICON_NAMES } from '../assets/aws-icons';

const EM_DASH = String.fromCharCode(0x2014);

export const AWS_URL = /^https:\/\/(docs\.)?aws\.amazon\.com\//;

const iconName = z.enum(ICON_NAMES, { error: (i) => `unknown icon "${String(i.input)}"` });

const recordSchema = z.object({
  // The guide or site, such as "RDS User Guide".
  guide: z.string().min(1),
  // The page title within that guide.
  title: z.string().min(1),
  url: z.url(),
  // The service the page covers; leave out for general guidance (Builders' Library, Well-Architected).
  service: iconName.optional(),
});

export type SourceRecord = z.infer<typeof recordSchema>;
export type Source = SourceRecord & { id: string };
export type SourceMap = Record<string, SourceRecord>;

const mapSchema = z.record(z.string().regex(/^[a-z0-9-]+$/, 'id must be lowercase letters, digits and hyphens'), recordSchema);

export function parseSources(raw: unknown): SourceMap {
  const result = mapSchema.safeParse(raw);
  const issues = result.success ? [] : result.error.issues.map((i) => `sources.${i.path.join('.')}: ${i.message}`);
  if (result.success) {
    for (const [id, s] of Object.entries(result.data)) {
      if (!AWS_URL.test(s.url)) issues.push(`source "${id}": url must be on aws.amazon.com or docs.aws.amazon.com`);
      // Blogs are a backup source; the guide says so, so readers can tell.
      if (s.url.startsWith('https://aws.amazon.com/blogs/') && !s.guide.startsWith('AWS blog')) {
        issues.push(`source "${id}": an AWS blog source needs a guide starting "AWS blog"`);
      }
      for (const [field, value] of Object.entries(s)) {
        if (value.includes(EM_DASH)) issues.push(`em dash in sources.${id}.${field}`);
      }
    }
  }
  if (issues.length || !result.success) throw new Error(`Invalid sources.yaml:\n- ${issues.join('\n- ')}`);
  return result.data;
}

export async function loadSources(file: string): Promise<SourceMap> {
  try {
    // uniqueKeys (the default) turns a repeated id into a parse error.
    return parseSources(parse(await readFile(file, 'utf8'), { uniqueKeys: true }));
  } catch (e) {
    throw new Error(`${basename(file)}: ${(e as Error).message}`);
  }
}

// Shared sources no lesson cites; listed so the build can fail on them.
export function unusedSourceIssues(sources: SourceMap, lessons: { sources: Source[] }[]): string[] {
  const cited = new Set(lessons.flatMap((l) => l.sources.map((s) => s.id)));
  return Object.keys(sources)
    .filter((id) => !cited.has(id))
    .map((id) => `source "${id}" is not cited by any lesson`);
}
