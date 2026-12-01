import { MigrationInterface, QueryRunner } from 'typeorm';

export class Writing1796040600000 implements MigrationInterface {
  name = 'Writing1796040600000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "attempts" ADD "essay" text`);
    await q.query(`ALTER TABLE "attempts" ADD "feedback" text`);
    await q.query(`ALTER TABLE "attempts" ADD "graded_at" timestamptz`);
    await q.query(`ALTER TABLE "attempts" ADD "graded_by" uuid`);
    await q.query(`ALTER TABLE "attempts" ADD CONSTRAINT "fk_attempts_grader" FOREIGN KEY ("graded_by") REFERENCES "users"("id") ON DELETE SET NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "attempts" DROP CONSTRAINT "fk_attempts_grader"`);
    await q.query(`ALTER TABLE "attempts" DROP COLUMN "graded_by"`);
    await q.query(`ALTER TABLE "attempts" DROP COLUMN "graded_at"`);
    await q.query(`ALTER TABLE "attempts" DROP COLUMN "feedback"`);
    await q.query(`ALTER TABLE "attempts" DROP COLUMN "essay"`);
  }
}
