import { MigrationInterface, QueryRunner } from 'typeorm';

export class Init1796040000000 implements MigrationInterface {
  name = 'Init1796040000000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`
      CREATE TABLE "centers" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "name" varchar(120) NOT NULL,
        "code" varchar(20) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "expires_at" date,
        "student_limit" int,
        "ai_monthly_limit" int NOT NULL DEFAULT 0,
        "max_student_devices" int NOT NULL DEFAULT 1,
        "force_password_change" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_centers" PRIMARY KEY ("id"),
        CONSTRAINT "uq_centers_code" UNIQUE ("code"),
        CONSTRAINT "ck_centers_limits" CHECK ((student_limit IS NULL OR student_limit >= 0) AND ai_monthly_limit >= 0 AND max_student_devices >= 1)
      )`);
    await q.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "center_id" uuid,
        "login" varchar(64) NOT NULL,
        "password_hash" varchar(100) NOT NULL,
        "full_name" varchar(120) NOT NULL,
        "role" varchar(20) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "must_change_password" boolean NOT NULL DEFAULT false,
        "failed_attempts" int NOT NULL DEFAULT 0,
        "locked_until" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_users" PRIMARY KEY ("id"),
        CONSTRAINT "uq_users_login" UNIQUE ("login"),
        CONSTRAINT "ck_users_role" CHECK (role IN ('super_admin','center_admin','teacher','student')),
        CONSTRAINT "ck_users_center" CHECK ((role = 'super_admin') = (center_id IS NULL)),
        CONSTRAINT "fk_users_center" FOREIGN KEY ("center_id") REFERENCES "centers"("id") ON DELETE RESTRICT
      )`);
    await q.query(`CREATE INDEX "ix_users_center_role" ON "users" ("center_id", "role")`);
    await q.query(`
      CREATE TABLE "sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "refresh_hash" char(64) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "fk_sessions_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )`);
    await q.query(`CREATE INDEX "ix_sessions_user" ON "sessions" ("user_id")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "sessions"`);
    await q.query(`DROP TABLE "users"`);
    await q.query(`DROP TABLE "centers"`);
  }
}
