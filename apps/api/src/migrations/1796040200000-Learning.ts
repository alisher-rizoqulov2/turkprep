import { MigrationInterface, QueryRunner } from 'typeorm';

export class Learning1796040200000 implements MigrationInterface {
  name = 'Learning1796040200000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "groups" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "center_id" uuid NOT NULL,
        "name" varchar(80) NOT NULL,
        "teacher_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_groups" PRIMARY KEY ("id"),
        CONSTRAINT "uq_groups_center_name" UNIQUE ("center_id", "name"),
        CONSTRAINT "fk_groups_center" FOREIGN KEY ("center_id") REFERENCES "centers"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_groups_teacher" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE SET NULL
      )`);
    await q.query(`
      CREATE TABLE "group_students" (
        "group_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        CONSTRAINT "pk_group_students" PRIMARY KEY ("group_id", "student_id"),
        CONSTRAINT "fk_group_students_group" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_group_students_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "ix_group_students_student" ON "group_students" ("student_id")`);
    await q.query(`
      CREATE TABLE "tests" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "title" varchar(160) NOT NULL,
        "level" varchar(10) NOT NULL,
        "duration_min" int NOT NULL,
        "is_published" boolean NOT NULL DEFAULT false,
        "content" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_tests" PRIMARY KEY ("id")
      )`);
    await q.query(`
      CREATE TABLE "assignments" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "center_id" uuid NOT NULL,
        "test_id" uuid NOT NULL,
        "group_id" uuid NOT NULL,
        "due_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_assignments" PRIMARY KEY ("id"),
        CONSTRAINT "uq_assignments_group_test" UNIQUE ("group_id", "test_id"),
        CONSTRAINT "fk_assignments_center" FOREIGN KEY ("center_id") REFERENCES "centers"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_assignments_test" FOREIGN KEY ("test_id") REFERENCES "tests"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_assignments_group" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT
      )`);
    await q.query(`CREATE INDEX "ix_assignments_center" ON "assignments" ("center_id")`);
    await q.query(`
      CREATE TABLE "attempts" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "assignment_id" uuid NOT NULL,
        "student_id" uuid NOT NULL,
        "started_at" timestamptz NOT NULL,
        "submitted_at" timestamptz,
        "answers" jsonb,
        "score" int,
        "total" int,
        "is_late" boolean NOT NULL DEFAULT false,
        CONSTRAINT "pk_attempts" PRIMARY KEY ("id"),
        CONSTRAINT "uq_attempts_assignment_student" UNIQUE ("assignment_id", "student_id"),
        CONSTRAINT "fk_attempts_assignment" FOREIGN KEY ("assignment_id") REFERENCES "assignments"("id") ON DELETE RESTRICT,
        CONSTRAINT "fk_attempts_student" FOREIGN KEY ("student_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "ix_attempts_student" ON "attempts" ("student_id")`);
  }

  async down(q: QueryRunner): Promise<void> {
    for (const table of ['attempts', 'assignments', 'tests', 'group_students', 'groups']) {
      await q.query(`DROP TABLE "${table}"`);
    }
  }
}
