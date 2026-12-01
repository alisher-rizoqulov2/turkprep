import { MigrationInterface, QueryRunner } from 'typeorm';

export class Media1796040500000 implements MigrationInterface {
  name = 'Media1796040500000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE "media" (
      "id" uuid NOT NULL DEFAULT gen_random_uuid(),
      "center_id" uuid,
      "created_by" uuid,
      "mime" varchar(40) NOT NULL,
      "size" int NOT NULL,
      "data" bytea NOT NULL,
      "created_at" timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT "pk_media" PRIMARY KEY ("id"),
      CONSTRAINT "fk_media_center" FOREIGN KEY ("center_id") REFERENCES "centers"("id") ON DELETE RESTRICT,
      CONSTRAINT "fk_media_creator" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL
    )`);
    await q.query(`CREATE INDEX "ix_media_center" ON "media" ("center_id")`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP TABLE "media"`);
  }
}
