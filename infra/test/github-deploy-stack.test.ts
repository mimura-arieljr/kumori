import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { ENV, GITHUB } from '../lib/app';
import { GitHubDeployStack } from '../lib/github-deploy-stack';

const template = (extra: object = {}) =>
  Template.fromStack(new GitHubDeployStack(new App(), 'GitHubDeployStack', { env: ENV, ...GITHUB, ...extra }));

test('trust policy pins aud and the production environment subject (both formats)', () => {
  template().hasResourceProperties('AWS::IAM::Role', {
    RoleName: 'kumori-github-deploy',
    AssumeRolePolicyDocument: {
      Statement: [
        Match.objectLike({
          Action: 'sts:AssumeRoleWithWebIdentity',
          Condition: {
            StringEquals: {
              'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
              'token.actions.githubusercontent.com:sub': [
                'repo:mimura-arieljr/kumori:environment:production',
                'repo:mimura-arieljr@94419433/kumori@1492605140:environment:production',
              ],
            },
          },
        }),
      ],
    },
  });
});

test('role can only assume cdk bootstrap roles in its own region', () => {
  const policies = Object.values(template().findResources('AWS::IAM::Policy'));
  const statements = policies.flatMap((p) => p.Properties.PolicyDocument.Statement);
  expect(statements).toEqual([
    {
      Effect: 'Allow',
      Action: 'sts:AssumeRole',
      Resource: 'arn:aws:iam::445839263812:role/cdk-hnb659fds-*-445839263812-ap-southeast-2',
    },
  ]);
});

test('creates a provider only when no existing ARN is given', () => {
  template().resourceCountIs('AWS::IAM::OIDCProvider', 1);
  template().hasResourceProperties('AWS::IAM::OIDCProvider', {
    Url: 'https://token.actions.githubusercontent.com',
    ClientIdList: ['sts.amazonaws.com'],
  });
  const existing = template({
    existingOidcProviderArn: 'arn:aws:iam::445839263812:oidc-provider/token.actions.githubusercontent.com',
  });
  existing.resourceCountIs('AWS::IAM::OIDCProvider', 0);
});

test('outputs the deploy role ARN', () => {
  template().hasOutput('DeployRoleArn', {});
});
