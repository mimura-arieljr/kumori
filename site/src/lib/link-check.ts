import type { Lesson } from './lesson-schema';
import type { Services } from './services';

export type LinkResult = { url: string; ok: boolean; status: number | 'error' };
type Fetcher = (url: string, init: RequestInit) => Promise<Response>;

// Every source and service url, once each.
export function collectUrls(lessons: Lesson[], services: Services): string[] {
  const urls = new Set<string>();
  for (const l of lessons) for (const s of l.sources) urls.add(s.url);
  for (const s of Object.values(services)) if (s.url) urls.add(s.url);
  return [...urls].sort();
}

// GET the page; one retry after a network error, a 5xx or a 429.
export async function checkUrl(url: string, fetcher: Fetcher = fetch, { retryDelayMs = 2000, timeoutMs = 15000 } = {}): Promise<LinkResult> {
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
      if (res.ok) return { url, ok: true, status };
      if (status < 500 && status !== 429) break;
    } catch {
      status = 'error';
    }
  }
  return { url, ok: false, status };
}
