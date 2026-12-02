import type { MigrationInterface, QueryRunner } from 'typeorm';
import { DefaultNamingStrategy } from 'typeorm';

export class Support1796040800000 implements MigrationInterface {
  name = 'Support1796040800000';

  async up(q: QueryRunner): Promise<void> {
    const guestUnique = new DefaultNamingStrategy().uniqueConstraintName('support_threads', ['guest_hash']);
    await q.query(`CREATE TABLE support_threads (
      id uuid DEFAULT gen_random_uuid() CONSTRAINT pk_support_threads PRIMARY KEY,
      center_id uuid NOT NULL CONSTRAINT fk_support_center REFERENCES centers(id) ON DELETE CASCADE,
      login varchar(80) NOT NULL,
      guest_hash varchar(64) NOT NULL CONSTRAINT "${guestUnique}" UNIQUE,
      updated_at timestamptz NOT NULL,
      guest_unread boolean NOT NULL DEFAULT false,
      admin_unread boolean NOT NULL DEFAULT true
    )`);
    await q.query('CREATE INDEX ix_support_center ON support_threads(center_id, updated_at)');
    await q.query(`CREATE TABLE support_messages (
      id uuid DEFAULT gen_random_uuid() CONSTRAINT pk_support_messages PRIMARY KEY,
      thread_id uuid NOT NULL CONSTRAINT fk_support_message_thread REFERENCES support_threads(id) ON DELETE CASCADE,
      from_admin boolean NOT NULL,
      text text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query('CREATE INDEX ix_support_messages_thread ON support_messages(thread_id, created_at)');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE support_messages');
    await q.query('DROP TABLE support_threads');
  }
}
