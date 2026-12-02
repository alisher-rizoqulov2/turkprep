import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Notices1796040900000 implements MigrationInterface {
  name = 'Notices1796040900000';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE center_announcements (
      id uuid DEFAULT gen_random_uuid() CONSTRAINT pk_center_announcements PRIMARY KEY,
      center_id uuid NOT NULL CONSTRAINT fk_announcements_center REFERENCES centers(id) ON DELETE CASCADE,
      title varchar(120) NOT NULL,
      text text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`);
    await q.query('CREATE INDEX ix_announcements_center ON center_announcements(center_id, created_at)');
    await q.query(`CREATE TABLE student_notice_reads (
      student_id uuid NOT NULL CONSTRAINT fk_notice_reads_student REFERENCES users(id) ON DELETE CASCADE,
      notice_key varchar(48) NOT NULL,
      CONSTRAINT pk_student_notice_reads PRIMARY KEY (student_id, notice_key)
    )`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE student_notice_reads');
    await q.query('DROP TABLE center_announcements');
  }
}
