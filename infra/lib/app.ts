import { join } from 'node:path';
import { App } from 'aws-cdk-lib';
import { GitHubDeployStack } from './github-deploy-stack';
import { SiteStack } from './site-stack';

// us-east-1: CloudFront logging v2 and custom-domain ACM certificates must live there.
export const ENV = { account: '445839263812', region: 'us-east-1' };

export function createApp(opts: { siteDistPath?: string } = {}): App {
  const app = new App();
  new SiteStack(app, 'SiteStack', {
    env: ENV,
    siteDistPath: opts.siteDistPath ?? join(__dirname, '..', '..', 'site', 'dist'),
  });
  new GitHubDeployStack(app, 'GitHubDeployStack', { env: ENV, repo: 'mimura-arieljr/kumori', branch: 'main' });
  return app;
}
