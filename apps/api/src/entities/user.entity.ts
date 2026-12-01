import { Check, Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { Role } from '@turkprep/shared';
import { Center } from './center.entity';

@Entity('users')
@Unique('uq_users_login', ['login'])
@Check('ck_users_role', `role IN ('super_admin','center_admin','teacher','student')`)
// super_admin markazsiz, qolgan hamma albatta bitta markazda
@Check('ck_users_center', `(role = 'super_admin') = (center_id IS NULL)`)
@Index('ix_users_center_role', ['centerId', 'role'])
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_users' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_users_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid', nullable: true })
  centerId: string | null;

  @Column({ type: 'varchar', length: 64 })
  login: string;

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
