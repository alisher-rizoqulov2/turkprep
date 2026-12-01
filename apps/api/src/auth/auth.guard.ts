import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import type { Role } from '@turkprep/shared';
import { centerIsOpen } from '../common/center-access';
import { Center } from '../entities/center.entity';
import { Session } from '../entities/session.entity';
import { User } from '../entities/user.entity';
import { ALLOW_BEFORE_PASSWORD_CHANGE, IS_PUBLIC, ROLES_KEY } from './decorators';

/**
 * Global guard: hamma endpoint yopiq, faqat @Public ochiq.
 * Foydalanuvchi, sessiya va markaz holati har so'rovda bazadan tekshiriladi,
 * shuning uchun bloklash darhol ishlaydi.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = ctx.switchToHttp().getRequest();
    const [scheme, token] = String(req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();

    let payload: { sub: string; sid: string };
    try {
      payload = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException();
    }

    const session = await this.db.getRepository(Session).findOneBy({ id: payload.sid, userId: payload.sub });
    if (!session || session.expiresAt < new Date()) throw new UnauthorizedException();
    const user = await this.db.getRepository(User).findOneBy({ id: payload.sub });
    if (!user || !user.isActive) throw new UnauthorizedException();
    let center: Center | null = null;
    if (user.centerId) {
      center = await this.db.getRepository(Center).findOneByOrFail({ id: user.centerId });
      if (!centerIsOpen(center)) throw new ForbiddenException('Markaz bloklangan yoki muddati tugagan');
    }

    const roles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, targets);
    if (roles && !roles.includes(user.role)) throw new ForbiddenException("Ruxsat yo'q");
    if (user.mustChangePassword && !this.reflector.getAllAndOverride<boolean>(ALLOW_BEFORE_PASSWORD_CHANGE, targets)) {
      throw new ForbiddenException('Avval parolni almashtiring');
    }

    req.actor = { user, center, sessionId: session.id };
    return true;
  }
}
