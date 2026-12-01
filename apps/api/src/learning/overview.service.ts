import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import type { CenterOverviewDto, CenterRowDto, GroupRowDto } from '@turkprep/shared';
import { centerIsOpen } from '../common/center-access';
import { Center } from '../entities/center.entity';
import { Assignment, Attempt, Group, GroupStudent } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { percent } from './scoring';

/** "O'qiyapti" deb hisoblash oynasi */
export const STUDY_DAYS = 30;

export interface Activity {
  count: number;
  score: number;
  total: number;
  last: Date;
}

export const studiedRecently = (last: Date | null | undefined, now = new Date()): boolean =>
  !!last && now.getTime() - last.getTime() <= STUDY_DAYS * 86_400_000;

@Injectable()
export class OverviewService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** O'quvchi bo'yicha topshirishlar (vazifa va mashq). centerId null: hamma markaz. */
  async activity(centerId: string | null): Promise<Map<string, Activity>> {
    const rows: (Activity & { studentId: string })[] = await this.db.query(
      `SELECT s.student_id AS "studentId", count(*)::int AS count, sum(s.score)::int AS score,
              sum(s.total)::int AS total, max(s.submitted_at) AS last
         FROM (SELECT student_id, score, total, submitted_at FROM attempts WHERE submitted_at IS NOT NULL
               UNION ALL
               SELECT student_id, score, total, submitted_at FROM practice_attempts WHERE submitted_at IS NOT NULL) s
         JOIN users u ON u.id = s.student_id
        WHERE u.role = 'student' AND ($1::uuid IS NULL OR u.center_id = $1::uuid)
        GROUP BY s.student_id`,
      [centerId],
    );
    return new Map(rows.map(({ studentId, ...a }) => [studentId, a]));
  }

  /**
   * Guruhlar jadvali. Chaqiruvchi guruhlarni ruxsat bo'yicha saralab beradi.
   * `studying` — faol va yaqinda ishlagan o'quvchilar id lari.
   */
  async groupRows(
    groups: Group[], members: GroupStudent[], students: User[], teachers: User[], studying: Set<string>,
  ): Promise<GroupRowDto[]> {
    if (!groups.length) return [];
    const assignments = await this.db.getRepository(Assignment).findBy({ groupId: In(groups.map((g) => g.id)) });
    const attempts = assignments.length
      ? await this.db.getRepository(Attempt).findBy({ assignmentId: In(assignments.map((a) => a.id)) })
      : [];
    const active = new Set(students.filter((s) => s.isActive).map((s) => s.id));
    return groups.map((g) => {
      const own = assignments.filter((a) => a.groupId === g.id);
      const done = attempts.filter((t) => t.submittedAt && own.some((a) => a.id === t.assignmentId));
      const people = members.filter((m) => m.groupId === g.id && active.has(m.studentId));
      return {
        id: g.id,
        name: g.name,
        teacherName: teachers.find((t) => t.id === g.teacherId)?.fullName ?? null,
        students: people.length,
        studying: people.filter((m) => studying.has(m.studentId)).length,
        assignments: own.length,
        averagePercent: percent(done.reduce((s, a) => s + a.score!, 0), done.reduce((s, a) => s + a.total!, 0)),
      };
    });
  }

  async centerRows(): Promise<CenterRowDto[]> {
    const centers = await this.db.getRepository(Center).find({ order: { name: 'ASC' } });
    const users = await this.db.getRepository(User).findBy({ role: In(['student', 'teacher']) });
    const groups = await this.db.getRepository(Group).find();
    const activity = await this.activity(null);
    return centers.map((c) => {
      const own = users.filter((u) => u.centerId === c.id);
      const students = own.filter((u) => u.role === 'student');
      const active = students.filter((u) => u.isActive);
      return {
        id: c.id,
        name: c.name,
        code: c.code,
        isOpen: centerIsOpen(c),
        students: active.length,
        studying: active.filter((u) => studiedRecently(activity.get(u.id)?.last)).length,
        teachers: own.filter((u) => u.role === 'teacher' && u.isActive).length,
        groups: groups.filter((g) => g.centerId === c.id).length,
        submissions: students.reduce((sum, u) => sum + (activity.get(u.id)?.count ?? 0), 0),
      };
    });
  }

  async center(id: string): Promise<CenterOverviewDto> {
    const center = await this.db.getRepository(Center).findOneBy({ id });
    if (!center) throw new NotFoundException('Markaz topilmadi');
    const repo = this.db.getRepository(User);
    const students = await repo.find({ where: { centerId: id, role: 'student' }, order: { fullName: 'ASC' } });
    const teachers = await repo.find({ where: { centerId: id, role: 'teacher' }, order: { fullName: 'ASC' } });
    const groups = await this.db.getRepository(Group).find({ where: { centerId: id }, order: { name: 'ASC' } });
    const members = groups.length
      ? await this.db.getRepository(GroupStudent).findBy({ groupId: In(groups.map((g) => g.id)) })
      : [];
    const activity = await this.activity(id);
    const studying = new Set(
      students.filter((s) => s.isActive && studiedRecently(activity.get(s.id)?.last)).map((s) => s.id),
    );
    const grouped = new Set(members.map((m) => m.studentId));
    const active = students.filter((s) => s.isActive);

    return {
      id: center.id,
      name: center.name,
      code: center.code,
      isOpen: centerIsOpen(center),
      students: active.length,
      studying: studying.size,
      withoutGroup: active.filter((s) => !grouped.has(s.id)).length,
      teachers: teachers.filter((t) => t.isActive).length,
      groups: groups.length,
      studentRows: students.map((s) => {
        const work = activity.get(s.id);
        return {
          id: s.id,
          fullName: s.fullName,
          login: s.login,
          isActive: s.isActive,
          isStudying: studying.has(s.id),
          groups: groups.filter((g) => members.some((m) => m.groupId === g.id && m.studentId === s.id)).map((g) => g.name),
          submissions: work?.count ?? 0,
          averagePercent: work ? percent(work.score, work.total) : null,
          lastActivityAt: work?.last.toISOString() ?? null,
        };
      }),
      teacherRows: teachers.map((t) => {
        const own = groups.filter((g) => g.teacherId === t.id);
        const people = new Set(
          members.filter((m) => own.some((g) => g.id === m.groupId)).map((m) => m.studentId),
        );
        return {
          id: t.id,
          fullName: t.fullName,
          login: t.login,
          isActive: t.isActive,
          groups: own.map((g) => g.name),
          students: active.filter((s) => people.has(s.id)).length,
        };
      }),
      groupRows: await this.groupRows(groups, members, students, teachers, studying),
    };
  }
}
