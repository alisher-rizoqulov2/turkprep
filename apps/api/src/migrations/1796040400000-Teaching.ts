import { MigrationInterface, QueryRunner } from 'typeorm';

export class Teaching1796040400000 implements MigrationInterface {
  name = 'Teaching1796040400000';

  async up(q: QueryRunner): Promise<void> {
    // Markazning o'z testlari: center_id = null bo'lsa umumiy bazadagi test
    await q.query(`ALTER TABLE "tests" ADD "center_id" uuid`);
    await q.query(`ALTER TABLE "tests" ADD "created_by" uuid`);
    await q.query(`ALTER TABLE "tests" ADD CONSTRAINT "fk_tests_center" FOREIGN KEY ("center_id") REFERENCES "centers"("id") ON DELETE RESTRICT`);
    await q.query(`ALTER TABLE "tests" ADD CONSTRAINT "fk_tests_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL`);
    await q.query(`CREATE INDEX "ix_tests_center" ON "tests" ("center_id")`);

    await q.query(`ALTER TABLE "assignments" ADD "kind" varchar(10) NOT NULL DEFAULT 'homework'`);
    await q.query(`ALTER TABLE "assignments" ADD "opens_at" timestamptz`);
    await q.query(`ALTER TABLE "assignments" ADD CONSTRAINT "ck_assignments_kind" CHECK (kind IN ('homework','exam'))`);
    // Imtihonning albatta yopilish vaqti bo'ladi: javoblar shundan keyin ochiladi
    await q.query(`ALTER TABLE "assignments" ADD CONSTRAINT "ck_assignments_exam_due" CHECK (kind <> 'exam' OR due_at IS NOT NULL)`);

    // Guruhga keyin qo'shilgan o'quvchiga oldin yopilgan vazifa "bajarmagan" deb yozilmasin
    await q.query(`ALTER TABLE "group_students" ADD "joined_at" timestamptz NOT NULL DEFAULT now()`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE "group_students" DROP COLUMN "joined_at"`);
    await q.query(`ALTER TABLE "assignments" DROP CONSTRAINT "ck_assignments_exam_due"`);
    await q.query(`ALTER TABLE "assignments" DROP CONSTRAINT "ck_assignments_kind"`);
    await q.query(`ALTER TABLE "assignments" DROP COLUMN "opens_at"`);
    await q.query(`ALTER TABLE "assignments" DROP COLUMN "kind"`);
    await q.query(`DROP INDEX "ix_tests_center"`);
    await q.query(`ALTER TABLE "tests" DROP CONSTRAINT "fk_tests_creator"`);
    await q.query(`ALTER TABLE "tests" DROP CONSTRAINT "fk_tests_center"`);
    await q.query(`ALTER TABLE "tests" DROP COLUMN "created_by"`);
    await q.query(`ALTER TABLE "tests" DROP COLUMN "center_id"`);
  }
}
