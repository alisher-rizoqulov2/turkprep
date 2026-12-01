import { MigrationInterface, QueryRunner } from 'typeorm';

export class PasswordCopy1796040100000 implements MigrationInterface {
  name = 'PasswordCopy1796040100000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" ADD "password_enc" text`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "users" DROP COLUMN "password_enc"`);
  }
}
