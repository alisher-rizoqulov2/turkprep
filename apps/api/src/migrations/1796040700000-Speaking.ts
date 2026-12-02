import { MigrationInterface, QueryRunner } from 'typeorm';

export class Speaking1796040700000 implements MigrationInterface {
  name = 'Speaking1796040700000';

  async up(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "attempts" ADD "spoken_audio" bytea');
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('ALTER TABLE "attempts" DROP COLUMN "spoken_audio"');
  }
}
