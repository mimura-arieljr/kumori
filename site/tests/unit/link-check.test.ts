import { describe, expect, test, vi } from 'vitest';
import { checkUrl, collectUrls, practiceHeadingOk, practiceId } from '../../src/lib/link-check';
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

describe('renumbered Well-Architected practices', () => {
  const url = 'https://docs.aws.amazon.com/wellarchitected/latest/framework/sec05-bp01.html';

  test('practiceId reads the id from a practice url', () => {
    expect(practiceId(url)).toBe('SEC05-BP01');
    expect(practiceId('https://docs.aws.amazon.com/vpc/latest/userguide/what-is-amazon-vpc.html')).toBeNull();
  });

  test('a practice page passes only when its title starts with its id', () => {
    expect(practiceHeadingOk(url, '<title>SEC05-BP01 Create network layers - AWS Well-Architected Framework</title>')).toBe(true);
    // A removed practice: the page still loads, then sends you to the framework home.
    expect(practiceHeadingOk(url, '<title>AWS Well-Architected Framework</title><meta http-equiv="refresh" content="0;URL=framework.html">')).toBe(false);
  });

  test('checkUrl flags a renumbered practice', async () => {
    const fetcher = async () => new Response('<title>AWS Well-Architected Framework</title>', { status: 200 });
    const gone = 'https://docs.aws.amazon.com/wellarchitected/latest/framework/sec04-bp04.html';
    expect(await checkUrl(gone, fetcher, noWait)).toEqual({ url: gone, ok: false, status: 'renumbered' });
  });

  test('a reused id fails when the page now shows a different practice', () => {
    const page = '<title>SEC05-BP01 Create network layers - AWS Well-Architected Framework</title>';
    expect(practiceHeadingOk(url, page, 'SEC05-BP01 Create network layers')).toBe(true);
    expect(practiceHeadingOk(url, page, 'sec05-bp01  create NETWORK layers')).toBe(true);
    // The same id now names another practice, like OPS06-BP03 after the 2026-11-16 revision.
    expect(practiceHeadingOk(url, page, 'SEC05-BP01 Implement threat detection')).toBe(false);
  });

  test('checkUrl flags a reused id when given the expected title', async () => {
    const fetcher = async () => new Response('<title>SEC05-BP01 Create network layers - AWS Well-Architected Framework</title>', { status: 200 });
    expect(await checkUrl(url, fetcher, { ...noWait, title: 'SEC05-BP01 Something else' })).toEqual({ url, ok: false, status: 'renumbered' });
  });

  test('checkUrl passes a practice whose title still matches', async () => {
    const fetcher = async () => new Response('<title>SEC05-BP01 Create network layers - AWS Well-Architected Framework</title>', { status: 200 });
    expect(await checkUrl(url, fetcher, noWait)).toEqual({ url, ok: true, status: 200 });
  });
});
