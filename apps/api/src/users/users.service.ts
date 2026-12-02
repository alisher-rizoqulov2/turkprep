import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import type { Role, UserDto } from '@turkprep/shared';
import type { Actor } from '../auth/decorators';
import { CredentialsVault } from '../common/credentials-vault';
import { hashPassword } from '../common/password';
import { isUniqueViolation } from '../common/db-errors';
import { Center } from '../entities/center.entity';
import { Session } from '../entities/session.entity';
import { User } from '../entities/user.entity';

/** Markaz admini faqat shu rollarni boshqaradi */
export const MANAGED_ROLES: Role[] = ['teacher', 'student'];

export interface NewUser {
  username: string;
  password: string;
  fullName: string;
  role: Role;
  phone?: string;
}

export const toUserDto = (u: User): UserDto => ({
  id: u.id,
  login: u.login,
  fullName: u.fullName,
  ...(u.role === 'student' ? { phone: u.phone } : {}),
  role: u.role,
  isActive: u.isActive,
  createdAt: u.createdAt.toISOString(),
});

@Injectable()
export class UsersService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly vault: CredentialsVault,
  ) {}

  /** Markaz har doim so'rov egasidan olinadi, so'rov ma'lumotidan emas */
  private centerOf(actor: Actor): string {
    if (!actor.user.centerId) throw new ForbiddenException("Ruxsat yo'q");
    return actor.user.centerId;
  }

  async list(actor: Actor, role?: Role): Promise<UserDto[]> {
    const roles = role ? MANAGED_ROLES.filter((r) => r === role) : MANAGED_ROLES;
    const users = await this.db.getRepository(User).find({
      where: { centerId: this.centerOf(actor), role: In(roles) },
      order: { createdAt: 'DESC' },
    });
    return users.map(toUserDto);
  }

  async createForActor(actor: Actor, input: NewUser): Promise<UserDto> {
    const centerId = this.centerOf(actor);
    return this.db.transaction((em) => this.createInCenter(em, centerId, input));
  }

  /** Hammasi yoki hech biri: bitta qatorda xato bo'lsa, qolganlari ham qo'shilmaydi */
  async importForActor(actor: Actor, rows: NewUser[]): Promise<UserDto[]> {
    const centerId = this.centerOf(actor);
    return this.db.transaction(async (em) => {
      const created: UserDto[] = [];
      for (const [index, row] of rows.entries()) {
        try {
          created.push(await this.createInCenter(em, centerId, row));
        } catch (e) {
          if (e instanceof ConflictException) throw new ConflictException(`${index + 1}-qator: ${e.message}`);
          throw e;
        }
      }
      return created;
    });
  }

  async createInCenter(em: EntityManager, centerId: string, input: NewUser): Promise<UserDto> {
    // Qulf: parallel so'rovlar o'quvchi limitidan oshib keta olmaydi
    const center = await em.findOne(Center, { where: { id: centerId }, lock: { mode: 'pessimistic_write' } });
    if (!center) throw new NotFoundException('Markaz topilmadi');
    if (input.role === 'student') await this.assertStudentSlot(em, center);
    const passwordHash = await hashPassword(input.password);
    const login = `${center.code}.${input.username.toLowerCase()}`;
    try {
      const user = await em.save(User, em.create(User, {
        centerId,
        login,
        passwordHash,
        passwordEnc: this.vault.encrypt(input.password, login),
        fullName: input.fullName.trim(),
        phone: input.role === 'student' ? input.phone ?? null : null,
        role: input.role,
        isActive: true,
        mustChangePassword: center.forcePasswordChange,
      }));
      return toUserDto(user);
    } catch (e) {
      if (isUniqueViolation(e)) {
        const constraint = (e as { driverError?: { constraint?: string } }).driverError?.constraint;
        throw new ConflictException(constraint === 'ux_users_center_phone' ? 'Bu telefon raqami markazda band' : 'Bu login band');
      }
      throw e;
    }
  }

  /** Bloklangan o'quvchi limitda joy egallamaydi */
  private async assertStudentSlot(em: EntityManager, center: Center): Promise<void> {
    if (center.studentLimit === null) return;
    const count = await em.countBy(User, { centerId: center.id, role: 'student', isActive: true });
    if (count >= center.studentLimit) throw new ConflictException("O'quvchilar limiti to'lgan");
  }

  /** Boshqa markaz foydalanuvchisi "topilmadi" bo'lib ko'rinadi */
  private async findManaged(em: EntityManager, actor: Actor, id: string): Promise<User> {
    const user = await em.findOneBy(User, { id, centerId: this.centerOf(actor), role: In(MANAGED_ROLES) });
    if (!user) throw new NotFoundException('Foydalanuvchi topilmadi');
    return user;
  }

  async update(actor: Actor, id: string, patch: { fullName?: string; isActive?: boolean; phone?: string | null }): Promise<UserDto> {
    const centerId = this.centerOf(actor);
    return this.db.transaction(async (em) => {
      const center = await em.findOneOrFail(Center, { where: { id: centerId }, lock: { mode: 'pessimistic_write' } });
      const user = await this.findManaged(em, actor, id);
      if (patch.isActive === true && !user.isActive && user.role === 'student') {
        await this.assertStudentSlot(em, center);
      }
      if (patch.fullName !== undefined) user.fullName = patch.fullName.trim();
      if (patch.isActive !== undefined) user.isActive = patch.isActive;
      if (patch.phone !== undefined && user.role === 'student' && user.phone !== patch.phone) {
        user.phone = patch.phone;
        user.recoveryHash = null;
        user.recoveryExpiresAt = null;
      }
      try {
        await em.save(user);
      } catch (e) {
        if (isUniqueViolation(e)) throw new ConflictException('Bu telefon raqami markazda band');
        throw e;
      }
      if (!user.isActive) await em.delete(Session, { userId: user.id });
      return toUserDto(user);
    });
  }

  async revealPassword(actor: Actor, id: string): Promise<{ password: string | null }> {
    const user = await this.findManaged(this.db.manager, actor, id);
    return this.readPassword(user.id);
  }

  /** Yangi parol qo'yiladi va foydalanuvchi hamma qurilmadan chiqariladi */
  async resetPassword(actor: Actor, id: string, password: string): Promise<void> {
    await this.db.transaction(async (em) => {
      const user = await this.findManaged(em, actor, id);
      await this.setPassword(em, user, actor.center!, password);
    });
  }

  // --- Super admin: markaz adminlari ---

  async listAdmins(centerId: string): Promise<UserDto[]> {
    const users = await this.db.getRepository(User).find({
      where: { centerId, role: 'center_admin' },
      order: { createdAt: 'ASC' },
    });
    return users.map(toUserDto);
  }

  private async findAdmin(em: EntityManager, centerId: string, id: string): Promise<User> {
    const user = await em.findOneBy(User, { id, centerId, role: 'center_admin' });
    if (!user) throw new NotFoundException('Admin topilmadi');
    return user;
  }

  async revealAdminPassword(centerId: string, id: string): Promise<{ password: string | null }> {
    const user = await this.findAdmin(this.db.manager, centerId, id);
    return this.readPassword(user.id);
  }

  async resetAdminPassword(centerId: string, id: string, password: string): Promise<void> {
    await this.db.transaction(async (em) => {
      const user = await this.findAdmin(em, centerId, id);
      const center = await em.findOneByOrFail(Center, { id: centerId });
      await this.setPassword(em, user, center, password);
    });
  }

  /** Faqat egaligi tekshirilgan id bilan chaqiriladi */
  private async readPassword(id: string): Promise<{ password: string | null }> {
    const user = await this.db.getRepository(User).createQueryBuilder('u')
      .addSelect('u.passwordEnc').where('u.id = :id', { id }).getOneOrFail();
    return { password: user.passwordEnc ? this.vault.decrypt(user.passwordEnc, user.login) : null };
  }

  private async setPassword(em: EntityManager, user: User, center: Center, password: string): Promise<void> {
    await em.update(User, user.id, {
      passwordHash: await hashPassword(password),
      passwordEnc: this.vault.encrypt(password, user.login),
      mustChangePassword: center.forcePasswordChange,
      failedAttempts: 0,
      lockedUntil: null,
      recoveryHash: null,
      recoveryExpiresAt: null,
    });
    await em.delete(Session, { userId: user.id });
  }
}
