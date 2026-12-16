import { WA_PRACTICE_URL, type Lesson } from './lesson-schema';
import type { Services } from './services';

// - "renumbered": a Well-Architected practice page that loads but no longer shows that practice.
export type LinkResult = { url: string; ok: boolean; status: number | 'error' | 'renumbered' };
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

// Every source and service url, once each.
export function collectUrls(lessons: Lesson[], services: Services): string[] {
  const urls = new Set<string>();
  for (const l of lessons) for (const s of l.sources) urls.add(s.url);
  for (const s of Object.values(services)) if (s.url) urls.add(s.url);
  return [...urls].sort();
}

// "SEC05-BP01" for a practice page url, else null.
export function practiceId(url: string): string | null {
  if (!WA_PRACTICE_URL.test(url)) return null;
  return url.slice(url.lastIndexOf('/') + 1, -'.html'.length).toUpperCase();
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toUpperCase();

// - A removed practice's url still loads, then redirects to the framework home.
// - So the page's title must still start with the practice id.
// - A reused id loads a different practice: given the source's title, the page must match it.
export function practiceHeadingOk(url: string, html: string, expectedTitle?: string): boolean {
  const id = practiceId(url);
  const title = norm(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? '');
  if (id === null || !title.startsWith(`${id} `)) return false;
  return expectedTitle === undefined || title.replace(/ - AWS WELL-ARCHITECTED FRAMEWORK$/, '') === norm(expectedTitle);
}

// GET the page; one retry after a network error, a 5xx or a 429.
// - `title`: the source's title, to catch a practice id reused for another practice.
export async function checkUrl(
  url: string,
  fetcher: Fetcher = fetch,
  { retryDelayMs = 2000, timeoutMs = 15000, title }: { retryDelayMs?: number; timeoutMs?: number; title?: string } = {},
): Promise<LinkResult> {
  let status: number | 'error' = 'error';
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, retryDelayMs));
    try {
      const res = await fetcher(url, {
        redirect: 'follow',
        headers: { 'User-Agent': 'kumori-link-check' },
        signal: AbortSignal.timeout(timeoutMs),
      });
      status = res.status;
      if (res.ok && practiceId(url) && !practiceHeadingOk(url, await res.text(), title)) return { url, ok: false, status: 'renumbered' };
      if (res.ok) return { url, ok: true, status };
      if (status < 500 && status !== 429) break;
    } catch {
      status = 'error';
    }
  }
  return { url, ok: false, status };
}
