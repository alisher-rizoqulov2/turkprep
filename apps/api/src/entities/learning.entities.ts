import { Check, Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryColumn, PrimaryGeneratedColumn, Unique } from 'typeorm';
import type { AssignmentKind, TestContent } from '@turkprep/shared';
import { Center } from './center.entity';
import { User } from './user.entity';

@Entity('groups')
@Unique('uq_groups_center_name', ['centerId', 'name'])
export class Group {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_groups' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_groups_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid' })
  centerId: string;

  @Column({ type: 'varchar', length: 80 })
  name: string;

  @ForeignKey(() => User, { name: 'fk_groups_teacher', onDelete: 'SET NULL' })
  @Column({ name: 'teacher_id', type: 'uuid', nullable: true })
  teacherId: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('group_students')
@Index('ix_group_students_student', ['studentId'])
export class GroupStudent {
  @ForeignKey(() => Group, { name: 'fk_group_students_group', onDelete: 'CASCADE' })
  @PrimaryColumn({ name: 'group_id', type: 'uuid', primaryKeyConstraintName: 'pk_group_students' })
  groupId: string;

  @ForeignKey(() => User, { name: 'fk_group_students_student', onDelete: 'CASCADE' })
  @PrimaryColumn({ name: 'student_id', type: 'uuid', primaryKeyConstraintName: 'pk_group_students' })
  studentId: string;

  @Column({ name: 'joined_at', type: 'timestamptz', default: () => 'now()' })
  joinedAt: Date;
}

/** Umumiy testlar bazasi. Vazifa berilgan test o'zgartirilmaydi, shuning uchun eski natijalar buzilmaydi. */
@Entity('tests')
@Index('ix_tests_center', ['centerId'])
export class Test {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_tests' })
  id: string;

  @Column({ type: 'varchar', length: 160 })
  title: string;

  @Column({ type: 'varchar', length: 10 })
  level: string;

  @Column({ name: 'duration_min', type: 'int' })
  durationMin: number;

  @Column({ name: 'is_published', type: 'boolean', default: false })
  isPublished: boolean;

  @Column({ type: 'jsonb' })
  content: TestContent;

  /** null: umumiy bazadagi test; aks holda faqat shu markazga ko'rinadi */
  @ForeignKey(() => Center, { name: 'fk_tests_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid', nullable: true })
  centerId: string | null;

  @ForeignKey(() => User, { name: 'fk_tests_creator', onDelete: 'SET NULL' })
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('assignments')
@Check('ck_assignments_kind', `kind IN ('homework','exam')`)
@Check('ck_assignments_exam_due', `kind <> 'exam' OR due_at IS NOT NULL`)
@Unique('uq_assignments_group_test', ['groupId', 'testId'])
@Index('ix_assignments_center', ['centerId'])
export class Assignment {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_assignments' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_assignments_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid' })
  centerId: string;

  @ForeignKey(() => Test, { name: 'fk_assignments_test', onDelete: 'RESTRICT' })
  @Column({ name: 'test_id', type: 'uuid' })
  testId: string;

  @ForeignKey(() => Group, { name: 'fk_assignments_group', onDelete: 'RESTRICT' })
  @Column({ name: 'group_id', type: 'uuid' })
  groupId: string;

  @Column({ name: 'due_at', type: 'timestamptz', nullable: true })
  dueAt: Date | null;

  @Column({ type: 'varchar', length: 10, default: 'homework' })
  kind: AssignmentKind;

  @Column({ name: 'opens_at', type: 'timestamptz', nullable: true })
  opensAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('attempts')
@Unique('uq_attempts_assignment_student', ['assignmentId', 'studentId'])
@Index('ix_attempts_student', ['studentId'])
export class Attempt {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_attempts' })
  id: string;

  @ForeignKey(() => Assignment, { name: 'fk_attempts_assignment', onDelete: 'RESTRICT' })
  @Column({ name: 'assignment_id', type: 'uuid' })
  assignmentId: string;

  @ForeignKey(() => User, { name: 'fk_attempts_student', onDelete: 'CASCADE' })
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

  @Column({ name: 'is_late', type: 'boolean', default: false })
  isLate: boolean;

  /** Yozma ish matni (topshirilguncha qoralama) */
  @Column({ type: 'text', nullable: true })
  essay: string | null;

  @Column({ name: 'spoken_audio', type: 'bytea', nullable: true, select: false })
  spokenAudio: Buffer | null;

  /** O'qituvchi izohi. Yozma ishda ball score ga (0-100) yoziladi, baholanguncha null. */
  @Column({ type: 'text', nullable: true })
  feedback: string | null;

  @Column({ name: 'graded_at', type: 'timestamptz', nullable: true })
  gradedAt: Date | null;

  @ForeignKey(() => User, { name: 'fk_attempts_grader', onDelete: 'SET NULL' })
  @Column({ name: 'graded_by', type: 'uuid', nullable: true })
  gradedBy: string | null;
}
