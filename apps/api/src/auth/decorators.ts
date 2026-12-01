import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Role } from '@turkprep/shared';
import type { Center } from '../entities/center.entity';
import type { User } from '../entities/user.entity';

/** So'rov egasi. Faqat server tomonida, bazadan o'qiladi. */
export interface Actor {
  user: User;
  center: Center | null;
  sessionId: string;
}

export const IS_PUBLIC = 'isPublic';
export const ROLES_KEY = 'roles';
export const ALLOW_BEFORE_PASSWORD_CHANGE = 'allowBeforePasswordChange';

export const Public = () => SetMetadata(IS_PUBLIC, true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
export const AllowBeforePasswordChange = () => SetMetadata(ALLOW_BEFORE_PASSWORD_CHANGE, true);
export const CurrentActor = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): Actor => ctx.switchToHttp().getRequest().actor,
);
