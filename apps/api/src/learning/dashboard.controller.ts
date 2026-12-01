import { Controller, Get } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not } from 'typeorm';
import type { AdminDashboardDto, CenterDashboardDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { centerIsOpen } from '../common/center-access';
import { Center } from '../entities/center.entity';
import { Attempt, Test } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { InsightsService } from './insights.service';
import { percent } from './scoring';
import { TeachingService } from './teaching.service';

@Controller('dashboard')
export class DashboardController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly teaching: TeachingService,
    private readonly insights: InsightsService,
  ) {}

  @Roles('super_admin')
  @Get('admin')
  async admin(): Promise<AdminDashboardDto> {
    const centers = await this.db.getRepository(Center).find();
    const users = this.db.getRepository(User);
    return {
      centers: centers.length,
      activeCenters: centers.filter((c) => centerIsOpen(c)).length,
      students: await users.countBy({ role: 'student', isActive: true }),
      teachers: await users.countBy({ role: 'teacher', isActive: true }),
      publishedTests: await this.db.getRepository(Test).countBy({ isPublished: true, centerId: IsNull() }),
      submissions: await this.db.getRepository(Attempt).countBy({ submittedAt: Not(IsNull()) }),
    };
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
    const latest = done.slice(0, 8);
    const names = latest.length ? await users.findBy({ centerId, id: In(latest.map((a) => a.studentId)) }) : [];
    const tests = assignments.length
      ? await this.db.getRepository(Test).findBy({ id: In(assignments.map((a) => a.testId)) })
      : [];
    const isTeacher = actor.user.role === 'teacher';
    return {
      students: isTeacher
        ? list.filter((w) => w.student.isActive).length
        : await users.countBy({ centerId, role: 'student', isActive: true }),
      teachers: isTeacher ? 1 : await users.countBy({ centerId, role: 'teacher', isActive: true }),
      groups: groups.length,
      assignments: assignments.length,
      submissions: done.length,
      averagePercent: percent(done.reduce((s, a) => s + a.score!, 0), done.reduce((s, a) => s + a.total!, 0)),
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
