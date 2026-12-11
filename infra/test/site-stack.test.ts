import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { ENV, createApp } from '../lib/app';
import { SiteStack } from '../lib/site-stack';

function fakeDist(): string {
  const dir = mkdtempSync(join(tmpdir(), 'kumori-dist-'));
  writeFileSync(join(dir, 'index.html'), '<h1>hi</h1>');
  return dir;
}

const template = Template.fromStack(new SiteStack(new App(), 'SiteStack', { siteDistPath: fakeDist(), env: ENV }));
const behavior = (props: object) =>
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({ DefaultCacheBehavior: Match.objectLike(props) }),
  });

test('every bucket blocks all public access', () => {
  const buckets = Object.values(template.findResources('AWS::S3::Bucket'));
  expect(buckets.length).toBeGreaterThanOrEqual(2);
  for (const b of buckets) {
    expect(b.Properties.PublicAccessBlockConfiguration).toEqual({
      BlockPublicAcls: true,
      BlockPublicPolicy: true,
      IgnorePublicAcls: true,
      RestrictPublicBuckets: true,
    });
  }
});

test('bucket policy denies non-TLS requests', () => {
  template.hasResourceProperties('AWS::S3::BucketPolicy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({ Effect: 'Deny', Condition: { Bool: { 'aws:SecureTransport': 'false' } } }),
      ]),
    },
  });
});

test('distribution uses an origin access control', () => {
  template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      Origins: Match.arrayWith([Match.objectLike({ OriginAccessControlId: Match.anyValue() })]),
    }),
  });
});

test('viewer protocol policy is redirect-to-https', () => {
  behavior({ ViewerProtocolPolicy: 'redirect-to-https' });
});

test('response headers policy is attached', () => {
  behavior({ ResponseHeadersPolicyId: Match.anyValue() });
});

test('viewer-request function is associated', () => {
  behavior({ FunctionAssociations: [Match.objectLike({ EventType: 'viewer-request' })] });
  template.hasResourceProperties('AWS::CloudFront::Function', {
    FunctionConfig: Match.objectLike({ Runtime: 'cloudfront-js-2.0' }),
  });
});

test('403 and 404 map to /404.html with response code 404', () => {
  template.hasResourceProperties('AWS::CloudFront::Distribution', {
    DistributionConfig: Match.objectLike({
      CustomErrorResponses: Match.arrayWith([
        Match.objectLike({ ErrorCode: 403, ResponseCode: 404, ResponsePagePath: '/404.html' }),
        Match.objectLike({ ErrorCode: 404, ResponseCode: 404, ResponsePagePath: '/404.html' }),
      ]),
    }),
  });
});

test('access logs are delivered to the log bucket', () => {
  template.hasResourceProperties('AWS::Logs::DeliverySource', { LogType: 'ACCESS_LOGS' });
  template.resourceCountIs('AWS::Logs::DeliveryDestination', 1);
  template.resourceCountIs('AWS::Logs::Delivery', 1);
  template.hasResourceProperties('AWS::S3::BucketPolicy', {
    PolicyDocument: {
      Statement: Match.arrayWith([
        Match.objectLike({ Effect: 'Allow', Principal: { Service: 'delivery.logs.amazonaws.com' }, Action: 's3:PutObject' }),
      ]),
    },
  });
});

test('site files are deployed to the bucket', () => {
  template.resourceCountIs('Custom::CDKBucketDeployment', 1);
});

test('stacks deploy to us-east-1 in the kumori account', () => {
  const app = createApp({ siteDistPath: fakeDist() });
  const stack = app.node.findChild('SiteStack') as SiteStack;
  expect(stack.region).toBe('us-east-1');
  expect(stack.account).toBe('445839263812');
});
