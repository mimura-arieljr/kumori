import { describe, expect, test, vi } from 'vitest';
import { checkUrl, collectUrls } from '../../src/lib/link-check';
import { parseLesson } from '../../src/lib/lesson-schema';
import type { Services } from '../../src/lib/services';
import { fixtureSources, rawFixture } from '../helpers';

const res = (status: number) => new Response(null, { status });
const noWait = { retryDelayMs: 0 };

describe('collectUrls', () => {
  test('each url once, from lessons and services, sorted', () => {
    const lesson = parseLesson(rawFixture(), fixtureSources());
    const services = {
      users: { name: 'Users', kind: 'k', what: 'w' },
      alb: { name: 'ALB', kind: 'k', what: 'w', url: 'https://docs.aws.amazon.com/example' },
      ec2: { name: 'EC2', kind: 'k', what: 'w', url: 'https://docs.aws.amazon.com/ec2' },
    } as unknown as Services;
    expect(collectUrls([lesson, lesson], services)).toEqual([
      'https://docs.aws.amazon.com/ec2',
      'https://docs.aws.amazon.com/example',
      'https://docs.aws.amazon.com/wellarchitected/latest/framework/rel11-bp01.html',
    ]);
  });
});

describe('checkUrl', () => {
  test('200 is ok', async () => {
    const fetcher = vi.fn(async () => res(200));
    expect(await checkUrl('https://x', fetcher, noWait)).toEqual({ url: 'https://x', ok: true, status: 200 });
  });

  test('404 is broken, with no retry', async () => {
    const fetcher = vi.fn(async () => res(404));
    expect(await checkUrl('https://x', fetcher, noWait)).toEqual({ url: 'https://x', ok: false, status: 404 });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  test('a 503 is retried once', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(res(503)).mockResolvedValueOnce(res(200));
    expect((await checkUrl('https://x', fetcher, noWait)).ok).toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test('a network error twice is reported as error', async () => {
    const fetcher = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    expect(await checkUrl('https://x', fetcher, noWait)).toEqual({ url: 'https://x', ok: false, status: 'error' });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test('sends a generic User-Agent and follows redirects', async () => {
    const fetcher = vi.fn(async (_url: string, _init: RequestInit) => res(200));
    await checkUrl('https://x', fetcher, noWait);
    const init = fetcher.mock.calls[0][1];
    expect(new Headers(init.headers).get('user-agent')).toBe('kumori-link-check');
    expect(init.redirect).toBe('follow');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });
});
