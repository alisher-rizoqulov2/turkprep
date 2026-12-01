import { MigrationInterface, QueryRunner } from 'typeorm';

export class Practice1796040300000 implements MigrationInterface {
  name = 'Practice1796040300000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "practice_attempts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "test_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "started_at" timestamptz NOT NULL,
        "submitted_at" timestamptz,
        "answers" jsonb,
        "score" int,
        "total" int,
        CONSTRAINT "pk_practice_attempts" PRIMARY KEY ("id"),
        CONSTRAINT "fk_practice_test" FOREIGN KEY ("test_id") REFERENCES "tests"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_practice_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "ix_practice_student" ON "practice_attempts" ("student_id")`);
    await q.query(`CREATE UNIQUE INDEX "uq_practice_open" ON "practice_attempts" ("test_id", "student_id") WHERE submitted_at IS NULL`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "practice_attempts"`);
  }
}
