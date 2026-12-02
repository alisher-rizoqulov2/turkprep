import { Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryGeneratedColumn } from 'typeorm';
import { Center } from './center.entity';

@Entity('support_threads')
@Index('ix_support_center', ['centerId', 'updatedAt'])
export class SupportThread {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_support_threads' })
  id: string;

  @ForeignKey(() => Center, { name: 'fk_support_center', onDelete: 'CASCADE' })
  @Column({ name: 'center_id', type: 'uuid' })
  centerId: string;

  @Column({ type: 'varchar', length: 80 })
  login: string;

  @Column({ name: 'guest_hash', type: 'varchar', length: 64, unique: true })
  guestHash: string;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'guest_unread', type: 'boolean', default: false })
  guestUnread: boolean;

  @Column({ name: 'admin_unread', type: 'boolean', default: true })
  adminUnread: boolean;
}

@Entity('support_messages')
@Index('ix_support_messages_thread', ['threadId', 'createdAt'])
export class SupportMessage {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_support_messages' })
  id: string;

  @ForeignKey(() => SupportThread, { name: 'fk_support_message_thread', onDelete: 'CASCADE' })
  @Column({ name: 'thread_id', type: 'uuid' })
  threadId: string;

  @Column({ name: 'from_admin', type: 'boolean' })
  fromAdmin: boolean;

  @Column({ type: 'text' })
  text: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
