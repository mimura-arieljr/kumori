import { join } from 'node:path';
import { App } from 'aws-cdk-lib';
import { GitHubDeployStack } from './github-deploy-stack';
import { SiteStack } from './site-stack';

// Sydney, chosen by the user. Future us-east-1 needs (ACM cert, logging v2) get their own stack.
export const ENV = { account: '445839263812', region: 'ap-southeast-2' };

export const GITHUB = {
  owner: 'mimura-arieljr',
  ownerId: 94419433,
  repo: 'kumori',
  repoId: 1492605140,
  environment: 'production',
};

export function createApp(opts: { siteDistPath?: string } = {}): App {
  const app = new App();
  new SiteStack(app, 'SiteStack', {
    env: ENV,
    siteDistPath: opts.siteDistPath ?? join(__dirname, '..', '..', 'site', 'dist'),
  });
  new GitHubDeployStack(app, 'GitHubDeployStack', { env: ENV, ...GITHUB });
  return app;
}
