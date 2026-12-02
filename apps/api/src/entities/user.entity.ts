import { Check, Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Role } from '@turkprep/shared';
import { Center } from './center.entity';

@Entity('users')
@Unique('uq_users_login', ['login'])
@Check('ck_users_role', `role IN ('super_admin','center_admin','teacher','student')`)
// super_admin markazsiz, qolgan hamma albatta bitta markazda
@Check('ck_users_center', `(role = 'super_admin') = (center_id IS NULL)`)
@Index('ix_users_center_role', ['centerId', 'role'])
@Index('ux_users_center_phone', ['centerId', 'phone'], { unique: true, where: 'phone IS NOT NULL' })
@Index('ix_users_phone', ['phone'], { where: 'phone IS NOT NULL' })
@Index('ux_users_recovery_hash', ['recoveryHash'], { unique: true, where: 'recovery_hash IS NOT NULL' })
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_users' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_users_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid', nullable: true })
  centerId: string | null;

  @Column({ type: 'varchar', length: 64 })
  login: string;

  @Column({ type: 'varchar', length: 16, nullable: true })
  phone: string | null;

  @Column({ name: 'recovery_hash', type: 'varchar', length: 64, nullable: true, select: false })
  recoveryHash: string | null;

  @Column({ name: 'recovery_expires_at', type: 'timestamptz', nullable: true, select: false })
  recoveryExpiresAt: Date | null;

  @Column({ name: 'password_hash', type: 'varchar', length: 100, select: false })
  passwordHash: string;

  /** Shifrlangan nusxa (CredentialsVault). Super adminda va eski akkauntlarda null. */
  @Column({ name: 'password_enc', type: 'text', nullable: true, select: false })
  passwordEnc: string | null;

  @Column({ name: 'full_name', type: 'varchar', length: 120 })
  fullName: string;

  @Column({ type: 'varchar', length: 20 })
  role: Role;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'must_change_password', type: 'boolean', default: false })
  mustChangePassword: boolean;

  @Column({ name: 'failed_attempts', type: 'int', default: 0 })
  failedAttempts: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
