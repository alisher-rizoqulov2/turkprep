import { BadRequestException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectDataSource } from '@nestjs/typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DataSource, EntityManager, Not } from 'typeorm';
import type { MeDto, TokensDto } from '@turkprep/shared';
import { CredentialsVault } from '../common/credentials-vault';
import { centerIsOpen } from '../common/center-access';
import { hashPassword, verifyPassword } from '../common/password';
import { Center } from '../entities/center.entity';
import { Session } from '../entities/session.entity';
import { User } from '../entities/user.entity';
import type { Actor } from './decorators';

const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
const PANEL_ROLES = ['super_admin', 'center_admin', 'teacher'];

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');

@Injectable()
export class AuthService {
  /** Mavjud bo'lmagan login ham bcrypt tekshiruvidan o'tadi (vaqt bo'yicha sezilmasin) */
  private readonly dummyHash = hashPassword(randomBytes(24).toString('base64url'));

  constructor(
    private readonly jwt: JwtService,
    @InjectDataSource() private readonly db: DataSource,
    private readonly vault: CredentialsVault,
  ) {}

  async login(login: string, password: string, client?: 'panel' | 'mobile'): Promise<TokensDto> {
    const dummyHash = await this.dummyHash;
    // Xato urinishlar soni saqlanib qolishi uchun istisno tranzaksiyadan tashqarida tashlanadi
    const result = await this.db.transaction(async (em) => {
      const user = await em
        .getRepository(User)
        .createQueryBuilder('u')
        .addSelect('u.passwordHash')
        .where('u.login = :login', { login: login.trim().toLowerCase() })
        .setLock('pessimistic_write')
        .getOne();
      const ok = await verifyPassword(password, user?.passwordHash ?? dummyHash);
      if (!user) return { error: 'credentials' as const };
      if (user.lockedUntil && user.lockedUntil > new Date()) return { error: 'locked' as const };
      if (!ok) {
        const failed = user.failedAttempts + 1;
        const lock = failed >= MAX_FAILED;
        await em.update(User, user.id, {
          failedAttempts: lock ? 0 : failed,
          lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : null,
        });
        return { error: 'credentials' as const };
      }
      if (!user.isActive) return { error: 'blocked' as const };
      // Sessiya ochilishidan oldin: aks holda o'quvchining telefondagi sessiyasi uzilib qolardi.
      // Ma'lumot himoyasi bunga emas, @Roles ga tayanadi.
      if (client === 'panel' && !PANEL_ROLES.includes(user.role)) return { error: 'panel' as const };
      const center = user.centerId ? await em.findOneByOrFail(Center, { id: user.centerId }) : null;
      if (center && !centerIsOpen(center)) return { error: 'center' as const };

      await em.update(User, user.id, { failedAttempts: 0, lockedUntil: null });
      return { tokens: await this.createSession(em, user, center) };
    });

    if ('tokens' in result) return result.tokens!;
    if (result.error === 'locked') throw new ForbiddenException("Ko'p xato urinish. 15 daqiqadan keyin urining");
    if (result.error === 'panel') throw new ForbiddenException('Web panel xodimlar uchun. O\'quvchilar telefon ilovasidan kiradi');
    if (result.error === 'blocked')throw new ForbiddenException('Akkaunt bloklangan');
    if (result.error === 'center') throw new ForbiddenException('Markaz bloklangan yoki muddati tugagan');
    throw new UnauthorizedException("Login yoki parol noto'g'ri");
  }

  /** O'quvchida qurilmalar soni cheklangan: yangi kirish eng eskisini chiqarib yuboradi */
  private async createSession(em: EntityManager, user: User, center: Center | null): Promise<TokensDto> {
    await em.createQueryBuilder().delete().from(Session)
      .where('user_id = :id AND expires_at < now()', { id: user.id }).execute();
    if (user.role === 'student' && center) {
      const active = await em.find(Session, { where: { userId: user.id }, order: { createdAt: 'DESC' } });
      const extra = active.slice(center.maxStudentDevices - 1);
      if (extra.length) await em.delete(Session, extra.map((s) => s.id));
    }
    const secret = randomBytes(32).toString('base64url');
    const session = await em.save(Session, em.create(Session, {
      userId: user.id,
      refreshHash: sha256(secret),
      expiresAt: new Date(Date.now() + SESSION_MS),
    }));
    return this.tokens(user.id, session.id, secret);
  }

  private async tokens(userId: string, sessionId: string, secret: string): Promise<TokensDto> {
    return {
      accessToken: await this.jwt.signAsync({ sub: userId, sid: sessionId }),
      refreshToken: `${sessionId}.${secret}`,
    };
  }

  async refresh(refreshToken: string): Promise<TokensDto> {
    const [sessionId, secret] = refreshToken.split('.');
    if (!/^[0-9a-f-]{36}$/.test(sessionId ?? '') || !secret) throw new UnauthorizedException();
    const repo = this.db.getRepository(Session);
    const session = await repo.findOneBy({ id: sessionId });
    if (!session || session.expiresAt < new Date()
      || !timingSafeEqual(Buffer.from(session.refreshHash), Buffer.from(sha256(secret)))) {
      throw new UnauthorizedException();
    }
    const user = await this.db.getRepository(User).findOneBy({ id: session.userId });
    if (!user?.isActive) throw new UnauthorizedException();
    if (user.centerId) {
      const center = await this.db.getRepository(Center).findOneByOrFail({ id: user.centerId });
      if (!centerIsOpen(center)) throw new ForbiddenException('Markaz bloklangan yoki muddati tugagan');
    }
    const next = randomBytes(32).toString('base64url');
    // Eski token bir marta ishlaydi (parallel so'rovlarda faqat bittasi yutadi)
    const updated = await repo.update(
      { id: session.id, refreshHash: session.refreshHash },
      { refreshHash: sha256(next), expiresAt: new Date(Date.now() + SESSION_MS) },
    );
    if (!updated.affected) throw new UnauthorizedException();
    return this.tokens(user.id, session.id, next);
  }

  async logout(actor: Actor): Promise<void> {
    await this.db.getRepository(Session).delete({ id: actor.sessionId });
  }

  async changePassword(actor: Actor, current: string, next: string): Promise<void> {
    const user = await this.db.getRepository(User).createQueryBuilder('u')
      .addSelect('u.passwordHash').where('u.id = :id', { id: actor.user.id }).getOneOrFail();
    if (!(await verifyPassword(current, user.passwordHash))) throw new BadRequestException("Joriy parol noto'g'ri");
    if (current === next) throw new BadRequestException('Yangi parol eskisidan farq qilishi kerak');
    const passwordHash = await hashPassword(next);
    await this.db.transaction(async (em) => {
      // Markaz boshqaradigan akkauntlarda ko'rinadigan nusxa ham yangilanadi
      const passwordEnc = actor.user.role === 'super_admin' ? null : this.vault.encrypt(next, actor.user.login);
      await em.update(User, user.id, { passwordHash, passwordEnc, mustChangePassword: false });
      await em.delete(Session, { userId: user.id, id: Not(actor.sessionId) });
    });
  }

  me({ user, center }: Actor): MeDto {
    return {
      id: user.id,
      login: user.login,
      fullName: user.fullName,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      center: center ? { id: center.id, name: center.name, code: center.code } : null,
    };
  }
}
