import { Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryColumn, PrimaryGeneratedColumn } from 'typeorm';
import { Center } from './center.entity';
import { User } from './user.entity';

@Entity('center_announcements')
@Index('ix_announcements_center', ['centerId', 'createdAt'])
export class CenterAnnouncement {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_center_announcements' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_announcements_center', onDelete: 'CASCADE' })
  @Column({ name: 'center_id', type: 'uuid' })
  centerId: string;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  text: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}

@Entity('student_notice_reads')
export class StudentNoticeRead {
  @ForeignKey(() => User, { name: 'fk_notice_reads_student', onDelete: 'CASCADE' })
  @PrimaryColumn({ name: 'student_id', type: 'uuid', primaryKeyConstraintName: 'pk_student_notice_reads' })
  studentId: string;

  @PrimaryColumn({ name: 'notice_key', type: 'varchar', length: 48, primaryKeyConstraintName: 'pk_student_notice_reads' })
  noticeKey: string;
}
