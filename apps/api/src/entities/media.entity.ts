import { Column, CreateDateColumn, Entity, ForeignKey, Index, PrimaryGeneratedColumn } from 'typeorm';
import { Center } from './center.entity';
import { User } from './user.entity';

/** Audio fayllar bazada saqlanadi: kunlik baza zaxirasiga o'zi kiradi */
@Entity('media')
@Index('ix_media_center', ['centerId'])
export class Media {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'pk_media' })
  id: string;

  /** null: umumiy bazadagi audio */
  @ForeignKey(() => Center, { name: 'fk_media_center', onDelete: 'RESTRICT' })
  @Column({ name: 'center_id', type: 'uuid', nullable: true })
  centerId: string | null;

  @ForeignKey(() => User, { name: 'fk_media_creator', onDelete: 'SET NULL' })
  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @Column({ type: 'varchar', length: 40 })
  mime: string;

  @Column({ type: 'int' })
  size: number;

  @Column({ type: 'bytea', select: false })
  data: Buffer;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
}
