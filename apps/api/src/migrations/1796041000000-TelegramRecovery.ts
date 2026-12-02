import type { MigrationInterface, QueryRunner } from 'typeorm';

export class TelegramRecovery1796041000000 implements MigrationInterface {
  name = 'TelegramRecovery1796041000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE users ADD phone varchar(16), ADD recovery_hash varchar(64), ADD recovery_expires_at timestamptz');
    await q.query('CREATE UNIQUE INDEX ux_users_center_phone ON users(center_id, phone) WHERE phone IS NOT NULL');
    await q.query('CREATE UNIQUE INDEX ux_users_recovery_hash ON users(recovery_hash) WHERE recovery_hash IS NOT NULL');
    await q.query('CREATE INDEX ix_users_phone ON users(phone) WHERE phone IS NOT NULL');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP INDEX ix_users_phone');
    await q.query('DROP INDEX ux_users_recovery_hash');
    await q.query('DROP INDEX ux_users_center_phone');
    await q.query('ALTER TABLE users DROP COLUMN recovery_expires_at, DROP COLUMN recovery_hash, DROP COLUMN phone');
  }
}
