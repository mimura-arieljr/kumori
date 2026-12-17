// Official AWS Architecture Icons, package Icon-package_07312026 (https://aws.amazon.com/architecture/icons/).
// Source files in the package:
// - users.svg: Resource-Icons/Res_General-Icons/Res_48_Light/Res_Users_48_Light.svg
// - office-building.svg: Resource-Icons/Res_General-Icons/Res_48_Light/Res_Office-building_48_Light.svg
// - route53.svg: Architecture-Service-Icons/Arch_Networking-Content-Delivery/48/Arch_Amazon-Route-53_48.svg
// - alb.svg: Architecture-Service-Icons/Arch_Networking-Content-Delivery/48/Arch_Elastic-Load-Balancing_48.svg
// - ec2.svg: Architecture-Service-Icons/Arch_Compute/48/Arch_Amazon-EC2_48.svg
// - auto-scaling.svg: Architecture-Service-Icons/Arch_Compute/48/Arch_Amazon-EC2-Auto-Scaling_48.svg
// - rds.svg: Architecture-Service-Icons/Arch_Databases/48/Arch_Amazon-RDS_48.svg
// - cloudfront.svg: Architecture-Service-Icons/Arch_Networking-Content-Delivery/48/Arch_Amazon-CloudFront_48.svg
// - cloudfront-functions.svg: Resource-Icons/Res_Networking-Content-Delivery/Res_Amazon-CloudFront_Functions_48.svg
// - sqs.svg: Architecture-Service-Icons/Arch_Application-Integration/48/Arch_Amazon-Simple-Queue-Service_48.svg
// - lambda.svg: Architecture-Service-Icons/Arch_Compute/48/Arch_AWS-Lambda_48.svg
// - cloudwatch.svg: Architecture-Service-Icons/Arch_Management-Tools/48/Arch_Amazon-CloudWatch_48.svg
// Icons are found by file name: <name>.svg for each name below.
const files = import.meta.glob<string>('./*.svg', { eager: true, query: '?url', import: 'default' });

export const ICON_NAMES = ['users', 'office-building', 'route53', 'alb', 'ec2', 'auto-scaling', 'rds', 'cloudfront', 'cloudfront-functions', 'sqs', 'lambda', 'cloudwatch'] as const;
export type IconName = (typeof ICON_NAMES)[number];

// General resource icons: not AWS services (no docs link or category), drawn with dark lines.
export const GENERAL_ICONS = ['users', 'office-building'] as const satisfies readonly IconName[];
export const isGeneralIcon = (name: string) => (GENERAL_ICONS as readonly string[]).includes(name);

export const iconSrc = Object.fromEntries(ICON_NAMES.map((n) => [n, files[`./${n}.svg`]])) as Record<IconName, string>;
