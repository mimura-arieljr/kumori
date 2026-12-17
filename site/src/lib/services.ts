import { readFile } from 'node:fs/promises';
import { parse } from 'yaml';
import { z } from 'zod';
import { ICON_NAMES, isGeneralIcon, type IconName } from '../assets/aws-icons';

// AWS Architecture Icons categories in use; each needs a colour in sources-by-step.css.
export const CATEGORIES = ['networking', 'compute', 'database', 'app-integration', 'management'] as const;
export type Category = (typeof CATEGORIES)[number];

// Besides the icon services: glossary entries for the frames a diagram draws.
export const FRAME_KEYS = ['region', 'availability-zone', 'vpc', 'public-subnet', 'private-subnet'] as const;
export type ServiceKey = IconName | (typeof FRAME_KEYS)[number];
export const SERVICE_KEYS: readonly ServiceKey[] = [...ICON_NAMES, ...FRAME_KEYS];

const entry = z.object({
  name: z.string().min(1),
  kind: z.string().min(1),
  what: z.string().min(1),
  url: z.url().optional(),
  category: z.enum(CATEGORIES).optional(),
  lastChecked: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'lastChecked must be YYYY-MM-DD'),
});
export type ServiceInfo = z.infer<typeof entry>;
export type Services = Record<ServiceKey, ServiceInfo>;

const EM_DASH = String.fromCharCode(0x2014);

export function parseServices(raw: unknown): Services {
  const shape = Object.fromEntries(SERVICE_KEYS.map((k) => [k, entry]));
  const result = z.object(shape).safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues.map((i) => `services.${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid services.yaml:\n- ${issues.join('\n- ')}`);
  }
  const services = result.data as Services;
  const issues: string[] = [];
  for (const k of SERVICE_KEYS) {
    const s = services[k];
    // Every AWS part links its AWS page; general icons are not AWS services.
    if (!isGeneralIcon(k) && !s.url) issues.push(`services.${k}: url is required`);
    // Icon services set the dot colour of their sources.
    if (!isGeneralIcon(k) && (ICON_NAMES as readonly string[]).includes(k) && !s.category) issues.push(`services.${k}: category is required`);
    for (const [field, value] of Object.entries(s)) {
      if (typeof value === 'string' && value.includes(EM_DASH)) issues.push(`em dash in services.${k}.${field}`);
    }
  }
  if (issues.length) throw new Error(`Invalid services.yaml:\n- ${issues.join('\n- ')}`);
  return services;
}

export async function loadServices(file: string): Promise<Services> {
  return parseServices(parse(await readFile(file, 'utf8')));
}
