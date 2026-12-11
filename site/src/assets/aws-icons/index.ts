// Official AWS Architecture Icons, package Icon-package_07312026 (https://aws.amazon.com/architecture/icons/).
// Source files in the package:
// - users.svg: Resource-Icons/Res_General-Icons/Res_48_Light/Res_Users_48_Light.svg
// - route53.svg: Architecture-Service-Icons/Arch_Networking-Content-Delivery/48/Arch_Amazon-Route-53_48.svg
// - alb.svg: Architecture-Service-Icons/Arch_Networking-Content-Delivery/48/Arch_Elastic-Load-Balancing_48.svg
// - ec2.svg: Architecture-Service-Icons/Arch_Compute/48/Arch_Amazon-EC2_48.svg
// - auto-scaling.svg: Architecture-Service-Icons/Arch_Compute/48/Arch_Amazon-EC2-Auto-Scaling_48.svg
// - rds.svg: Architecture-Service-Icons/Arch_Databases/48/Arch_Amazon-RDS_48.svg
import alb from './alb.svg?url';
import autoScaling from './auto-scaling.svg?url';
import ec2 from './ec2.svg?url';
import rds from './rds.svg?url';
import route53 from './route53.svg?url';
import users from './users.svg?url';

export const ICON_NAMES = ['users', 'route53', 'alb', 'ec2', 'auto-scaling', 'rds'] as const;
export type IconName = (typeof ICON_NAMES)[number];

export const iconSrc: Record<IconName, string> = {
  users,
  route53,
  alb,
  ec2,
  'auto-scaling': autoScaling,
  rds,
};
