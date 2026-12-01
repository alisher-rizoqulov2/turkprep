import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not } from 'typeorm';
import type { AdminDashboardDto, CenterDashboardDto, CenterOverviewDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { Attempt, Test } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { InsightsService } from './insights.service';
import { OverviewService, studiedRecently } from './overview.service';
import { meanPercent } from './scoring';
import { TeachingService } from './teaching.service';

@Controller('dashboard')
export class DashboardController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly teaching: TeachingService,
    private readonly insights: InsightsService,
    private readonly overview: OverviewService,
  ) {}

  @Roles('super_admin')
  @Get('admin')
  async admin(): Promise<AdminDashboardDto> {
    const rows = await this.overview.centerRows();
    const sum = (key: 'students' | 'studying' | 'teachers' | 'submissions') => rows.reduce((s, r) => s + r[key], 0);
    return {
      centers: rows.length,
      activeCenters: rows.filter((r) => r.isOpen).length,
      students: sum('students'),
      studying: sum('studying'),
      teachers: sum('teachers'),
      publishedTests: await this.db.getRepository(Test).countBy({ isPublished: true, centerId: IsNull() }),
      submissions: sum('submissions'),
      centerRows: rows,
    };
  }

  @Roles('super_admin')
  @Get('centers/:id')
  centerOverview(@Param('id', ParseUUIDPipe) id: string): Promise<CenterOverviewDto> {
    return this.overview.center(id);
  }

  /** Markaz admini butun markazni, o'qituvchi o'z guruhlarini ko'radi */
  @Roles('center_admin', 'teacher')
  @Get('center')
  async center(@CurrentActor() actor: Actor): Promise<CenterDashboardDto> {
    const centerId = actor.user.centerId!;
    const users = this.db.getRepository(User);
    const groups = await this.teaching.groups(actor);
    const members = await this.teaching.members(groups.map((g) => g.id));
    const memberIds = [...new Set(members.map((m) => m.studentId))];
    const { assignments, list } = await this.insights.work(groups, members, memberIds);
    // Guruhdan chiqarilgan o'quvchining topshirgani ham hisobda qoladi
    const done = assignments.length
      ? await this.db.getRepository(Attempt).find({
          where: { assignmentId: In(assignments.map((a) => a.id)), submittedAt: Not(IsNull()) },
          order: { submittedAt: 'DESC' },
        })
      : [];
    const latest = done.filter((a) => a.score !== null).slice(0, 8);
    const names = latest.length ? await users.findBy({ centerId, id: In(latest.map((a) => a.studentId)) }) : [];
    const tests = assignments.length
      ? await this.db.getRepository(Test).findBy({ id: In(assignments.map((a) => a.testId)) })
      : [];
    const isTeacher = actor.user.role === 'teacher';
    // O'qituvchiga faqat o'z o'quvchilari va ko'ra oladigan topshirishlari hisoblanadi
    const people = isTeacher
      ? list.map((w) => w.student)
      : await users.findBy({ centerId, role: 'student' });
    const activity = isTeacher ? null : await this.overview.activity(centerId);
    const lastOf = (id: string) => activity
      ? activity.get(id)?.last
      : list.find((w) => w.student.id === id)?.submissions.at(-1)?.submittedAt;
    const studying = new Set(people.filter((s) => s.isActive && studiedRecently(lastOf(s.id))).map((s) => s.id));
    const grouped = new Set(memberIds);
    const teacherList = await users.findBy({ centerId, id: In(groups.flatMap((g) => g.teacherId ? [g.teacherId] : [])) });
    return {
      studying: studying.size,
      withoutGroup: isTeacher ? 0 : people.filter((s) => s.isActive && !grouped.has(s.id)).length,
      groupRows: await this.overview.groupRows(groups, members, people, teacherList, studying),
      students: isTeacher
        ? list.filter((w) => w.student.isActive).length
        : await users.countBy({ centerId, role: 'student', isActive: true }),
      teachers: isTeacher ? 1 : await users.countBy({ centerId, role: 'teacher', isActive: true }),
      groups: groups.length,
      assignments: assignments.length,
      submissions: done.length,
      pendingReview: done.filter((a) => a.score === null).length,
      averagePercent: meanPercent(done),
      recent: latest.map((a) => {
        const testId = assignments.find((x) => x.id === a.assignmentId)!.testId;
        return {
          studentName: names.find((s) => s.id === a.studentId)?.fullName ?? '',
          testTitle: tests.find((t) => t.id === testId)!.title,
          score: a.score!,
          total: a.total!,
          submittedAt: a.submittedAt!.toISOString(),
        };
      }),
      attention: this.insights.attention(list),
    };
  }
}
