import { Column, Entity, ForeignKey, Index, PrimaryGeneratedColumn } from 'typeorm';
import { Test } from './learning.entities';
import { User } from './user.entity';

/** Erkin mashq: qayta ishlash mumkin, har urinish saqlanadi. Bir vaqtda bitta ochiq urinish. */
@Entity('practice_attempts')
@Index('ix_practice_student', ['studentId'])
@Index('uq_practice_open', ['testId', 'studentId'], { unique: true, where: '(submitted_at IS NULL)' })
export class PracticeAttempt {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_practice_attempts' })
  id: string;

  @ForeignKey(() => Test, { name: 'fk_practice_test', onDelete: 'RESTRICT' })
  @Column({ name: 'test_id', type: 'uuid' })
  testId: string;

  @ForeignKey(() => User, { name: 'fk_practice_student', onDelete: 'CASCADE' })
  @Column({ name: 'student_id', type: 'uuid' })
  studentId: string;

  @Column({ name: 'started_at', type: 'timestamptz' })
  startedAt: Date;

  @Column({ name: 'submitted_at', type: 'timestamptz', nullable: true })
  submittedAt: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  answers: (number | null)[] | null;

  @Column({ type: 'int', nullable: true })
  score: number | null;

  @Column({ type: 'int', nullable: true })
  total: number | null;
}
