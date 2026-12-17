import { describe, expect, test } from 'vitest';
import { parseLesson, type Step } from '../../src/lib/lesson-schema';
import { partInfo, rightNow } from '../../src/lib/part-info';
import type { Services } from '../../src/lib/services';
import { fixtureSources, rawFixture } from '../helpers';

const lesson = parseLesson(rawFixture(), fixtureSources());
const base = lesson.steps[0];
const step = (extra: Partial<Step>): Step => ({ ...base, state: {}, badges: {}, ...extra });
const app1 = { kind: 'node' as const, id: 'app1' };

const svc = (name: string, kind: string, url?: string) => ({
  name,
  kind,
  what: `${name} does one thing. It also does another.`,
  url,
  lastChecked: '2026-12-12',
});
const services: Services = {
  users: svc('Users', 'People using the app'),
  'office-building': svc('Outside company', 'Not part of AWS'),
  route53: svc('Amazon Route 53', 'DNS service', 'https://docs.aws.amazon.com/r53'),
  alb: svc('Application Load Balancer', 'Elastic Load Balancing', 'https://docs.aws.amazon.com/alb'),
  ec2: svc('Amazon EC2 instance', 'Virtual server', 'https://docs.aws.amazon.com/ec2'),
  rds: svc('Amazon RDS', 'Managed relational database', 'https://docs.aws.amazon.com/rds'),
  cloudfront: svc('Amazon CloudFront', 'Content delivery network', 'https://docs.aws.amazon.com/cf'),
  'cloudfront-functions': svc('CloudFront Functions', 'Code at the edge', 'https://docs.aws.amazon.com/cff'),
  cloudwatch: svc('Amazon CloudWatch', 'Monitoring and alarms', 'https://docs.aws.amazon.com/cw'),
  sqs: svc('Amazon SQS', 'Message queue', 'https://docs.aws.amazon.com/sqs'),
  lambda: svc('AWS Lambda', 'Serverless compute', 'https://docs.aws.amazon.com/lambda'),
  'auto-scaling': svc('Amazon EC2 Auto Scaling', 'Scaling service', 'https://docs.aws.amazon.com/as'),
  region: svc('AWS Region', 'Geographic area', 'https://docs.aws.amazon.com/reg'),
  'availability-zone': svc('Availability Zone', 'Isolated location', 'https://docs.aws.amazon.com/az'),
  vpc: svc('Amazon VPC', 'Your own private network', 'https://docs.aws.amazon.com/vpc'),
  'public-subnet': svc('Public subnet', 'Subnet with a route to the internet', 'https://docs.aws.amazon.com/pub'),
  'private-subnet': svc('Private subnet', 'Subnet with no route to the internet', 'https://docs.aws.amazon.com/priv'),
};

describe('rightNow', () => {
  test('down uses the badge text, or "not answering"', () => {
    expect(rightNow(lesson, step({ state: { app1: 'down' }, badges: { app1: { text: 'failed 2 checks', tone: 'bad' } } }), app1)).toEqual({
      text: 'Down: failed 2 checks',
      tone: 'bad',
    });
    expect(rightNow(lesson, step({ state: { app1: 'down' } }), app1)).toEqual({ text: 'Down: not answering', tone: 'bad' });
  });

  test('degraded', () => {
    const now = rightNow(lesson, step({ state: { app1: 'degraded' }, badges: { app1: { text: 'slow' } } }), app1);
    expect(now).toEqual({ text: 'Degraded: slow', tone: 'warn' });
  });

  test('promoting and new', () => {
    expect(rightNow(lesson, step({ state: { app1: 'promoting' } }), app1)).toEqual({ text: 'Being promoted to primary', tone: 'warn' });
    expect(rightNow(lesson, step({ state: { app1: 'new' } }), app1)).toEqual({ text: 'Just launched by Auto Scaling', tone: 'good' });
  });

  test('a badge alone is shown capitalised with its tone', () => {
    expect(rightNow(lesson, step({ badges: { app1: { text: 'about 2x load', tone: 'warn' } } }), app1)).toEqual({
      text: 'About 2x load',
      tone: 'warn',
    });
    expect(rightNow(lesson, step({ badges: { app1: { text: 'about 25%' } } }), app1)).toEqual({ text: 'About 25%', tone: 'neutral' });
  });

  test('otherwise working normally', () => {
    expect(rightNow(lesson, step({}), app1)).toEqual({ text: 'Working normally', tone: 'good' });
  });

  test('a down zone frame is unreachable', () => {
    expect(rightNow(lesson, step({ state: { 'zone-a': 'down' } }), { kind: 'frame', id: 'zone-a' })).toEqual({
      text: 'Unreachable',
      tone: 'bad',
    });
  });
});

describe('rightNow for a new box', () => {
  test('a new box that is not a server is "Just added", or shows its badge', () => {
    const raw = rawFixture();
    raw.diagram.nodes.push({ id: 'q', label: 'Order queue', icon: 'sqs', at: { x: 680, y: 130 }, role: 'Holds work.' });
    const l = parseLesson(raw, fixtureSources());
    const q = { kind: 'node' as const, id: 'q' };
    expect(rightNow(l, step({ state: { q: 'new' } }), q)).toEqual({ text: 'Just added', tone: 'good' });
    expect(rightNow(l, step({ state: { q: 'new' }, badges: { q: { text: 'orders waiting' } } }), q)).toEqual({ text: 'Orders waiting', tone: 'good' });
  });
});

describe('partInfo', () => {
  test('an app server is titled by its label, with the service name as its kind', () => {
    const info = partInfo(lesson, services, base, app1);
    expect(info.title).toBe('App 1');
    expect(info.kind).toBe('Amazon EC2 instance');
    expect(info.label).toBe('App 1 (Amazon EC2 instance)');
    expect(info.role).toBe('Runs the app in zone A.');
    expect(info.firstSentence).toBe('Amazon EC2 instance does one thing.');
    expect(info.url).toBe('https://docs.aws.amazon.com/ec2');
    expect(info.icon).toBeTruthy();
  });

  test('CloudWatch is titled by its service name', () => {
    const raw = rawFixture();
    raw.diagram.nodes.push({ id: 'cw', label: 'CloudWatch', icon: 'cloudwatch', at: { x: 820, y: 400 }, role: 'Watches.' });
    const l = parseLesson(raw, fixtureSources());
    expect(partInfo(l, services, l.steps[0], { kind: 'node', id: 'cw' })).toMatchObject({ title: 'Amazon CloudWatch', kind: 'Monitoring and alarms' });
  });

  test('a queue, a worker and a waiting room are titled by their labels', () => {
    const raw = rawFixture();
    raw.diagram.nodes.push(
      { id: 'q', label: 'Order queue', icon: 'sqs', at: { x: 680, y: 130 }, role: 'Holds work.' },
      { id: 'w', label: 'Ticket worker', icon: 'lambda', at: { x: 820, y: 130 }, role: 'Does work.' },
      { id: 'wr', label: 'Waiting room', icon: 'cloudfront-functions', at: { x: 680, y: 400 }, role: 'Lets fans in.' },
      { id: 'cdn', label: 'CloudFront', icon: 'cloudfront', at: { x: 820, y: 400 }, role: 'Serves pages.' },
    );
    const l = parseLesson(raw, fixtureSources());
    const info = (id: string) => partInfo(l, services, l.steps[0], { kind: 'node', id });
    expect(info('q')).toMatchObject({ title: 'Order queue', kind: 'Amazon SQS' });
    expect(info('w')).toMatchObject({ title: 'Ticket worker', kind: 'AWS Lambda' });
    expect(info('wr')).toMatchObject({ title: 'Waiting room', kind: 'CloudFront Functions' });
    expect(info('cdn')).toMatchObject({ title: 'Amazon CloudFront', kind: 'Content delivery network' });
  });

  test('a service node is titled by the service name and kind', () => {
    const info = partInfo(lesson, services, base, { kind: 'node', id: 'lb' });
    expect(info.title).toBe('Application Load Balancer');
    expect(info.kind).toBe('Elastic Load Balancing');
    expect(info.label).toBe('Application Load Balancer');
  });

  test('VPC and subnet frames use their own glossary entries', () => {
    const raw = rawFixture();
    raw.diagram.frames.push(
      { id: 'vpc', kind: 'vpc', label: 'VPC', rect: { x: 2, y: 2, w: 950, h: 530 } },
      { id: 'priv', kind: 'private-subnet', label: 'Private subnets', rect: { x: 900, y: 60, w: 40, h: 40 } },
    );
    const l = parseLesson(raw, fixtureSources());
    const info = partInfo(l, services, l.steps[0], { kind: 'frame', id: 'priv' });
    expect(info).toMatchObject({ title: 'Private subnets', kind: 'Private subnet', url: 'https://docs.aws.amazon.com/priv' });
    expect(partInfo(l, services, l.steps[0], { kind: 'frame', id: 'vpc' }).kind).toBe('Amazon VPC');
  });

  test('a zone frame uses the zone glossary entry', () => {
    const info = partInfo(lesson, services, base, { kind: 'frame', id: 'zone-a' });
    expect(info.title).toBe('Zone A');
    expect(info.kind).toBe('Availability Zone');
    expect(info.url).toBe('https://docs.aws.amazon.com/az');
  });

  test('marks a general icon for the dialog', () => {
    expect(partInfo(lesson, services, base, { kind: 'node', id: 'users' }).general).toBe(true);
    expect(partInfo(lesson, services, base, { kind: 'node', id: 'lb' }).general).toBeUndefined();
  });

  test('users have no docs link', () => {
    expect(partInfo(lesson, services, base, { kind: 'node', id: 'users' }).url).toBeUndefined();
  });
});
