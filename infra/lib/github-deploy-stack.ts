import { CfnOutput, Stack, type StackProps } from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import type { Construct } from 'constructs';

export interface GitHubDeployStackProps extends StackProps {
  owner: string;
  ownerId: number;
  repo: string;
  repoId: number;
  environment: string;
  existingOidcProviderArn?: string;
}

const GITHUB_OIDC = 'token.actions.githubusercontent.com';

// Role GitHub Actions assumes via OIDC; it can only hand off to this region's CDK bootstrap roles.
export class GitHubDeployStack extends Stack {
  constructor(scope: Construct, id: string, props: GitHubDeployStackProps) {
    super(scope, id, props);

    // - One provider per URL per account; reuse it if it already exists.
    // - No thumbprints: IAM retrieves the provider's CA thumbprint itself.
    const providerArn =
      props.existingOidcProviderArn ??
      new iam.OidcProviderNative(this, 'GitHubOidc', {
        url: `https://${GITHUB_OIDC}`,
        clientIds: ['sts.amazonaws.com'],
      }).oidcProviderArn;

    const role = new iam.Role(this, 'DeployRole', {
      roleName: 'kumori-github-deploy',
      description: 'GitHub Actions deploy role for kumori (production environment only)',
      assumedBy: new iam.WebIdentityPrincipal(providerArn, {
        StringEquals: {
          [`${GITHUB_OIDC}:aud`]: 'sts.amazonaws.com',
          // - Only jobs in the gated GitHub environment (required reviewer) can deploy.
          // - Repos created after 2026-07-15 use the immutable OWNER@ID/REPO@ID subject format.
          [`${GITHUB_OIDC}:sub`]: [
            `repo:${props.owner}/${props.repo}:environment:${props.environment}`,
            `repo:${props.owner}@${props.ownerId}/${props.repo}@${props.repoId}:environment:${props.environment}`,
          ],
        },
      }),
    });

    role.addToPolicy(
      new iam.PolicyStatement({
        actions: ['sts:AssumeRole'],
        resources: [`arn:aws:iam::${this.account}:role/cdk-hnb659fds-*-${this.account}-${this.region}`],
      }),
    );

    new CfnOutput(this, 'DeployRoleArn', { value: role.roleArn });
  }
}
