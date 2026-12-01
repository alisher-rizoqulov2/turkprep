import { Check, Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('centers')
@Unique('uq_centers_code', ['code'])
@Check('ck_centers_limits', '(student_limit IS NULL OR student_limit >= 0) AND ai_monthly_limit >= 0 AND max_student_devices >= 1')
export class Center {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_centers' })
  id: string;

  @Column({ type: 'varchar', length: 120 })
  name: string;

  /** Loginlar shu kod bilan boshlanadi: kod.username */
  @Column({ type: 'varchar', length: 20 })
  code: string;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  /** Shu sana (UTC) ham amal qiladi. null = muddatsiz */
  @Column({ name: 'expires_at', type: 'date', nullable: true })
  expiresAt: string | null;

  /** null = cheklanmagan */
  @Column({ name: 'student_limit', type: 'int', nullable: true })
  studentLimit: number | null;

  @Column({ name: 'ai_monthly_limit', type: 'int', default: 0 })
  aiMonthlyLimit: number;

  @Column({ name: 'max_student_devices', type: 'int', default: 1 })
  maxStudentDevices: number;

  @Column({ name: 'force_password_change', type: 'boolean', default: false })
  forcePasswordChange: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
