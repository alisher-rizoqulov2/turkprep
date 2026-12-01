import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsOptional, IsUUID, Matches } from 'class-validator';
import { DataSource, In } from 'typeorm';
import type { GroupOverviewDto, MistakeDto, MonthlyReportDto, StudentProfileDto, StudentWorkItemDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { User } from '../entities/user.entity';
import { AssignmentsService } from './assignments.service';
import { InsightsService } from './insights.service';
import { answersHidden, averageOf, monthlyScore } from './progress';
import { ResultsService } from './results.service';
import { percent, questionsOf } from './scoring';
import { dayKey, streakDays } from './stats';
import { TeachingService } from './teaching.service';

class MonthlyQuery {
  @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'Oy YYYY-MM ko\'rinishida bo\'lsin' }) month: string;
  @IsOptional() @IsUUID() groupId?: string;
}

@Roles('center_admin', 'teacher')
@Controller()
export class InsightsController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly teaching: TeachingService,
    private readonly insights: InsightsService,
    private readonly assignments: AssignmentsService,
    private readonly results: ResultsService,
  ) {}

  /** Guruh sahifasi: kim qaysi vazifani qanday bajargan */
  @Get('groups/:id/overview')
  async group(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<GroupOverviewDto> {
    const group = await this.teaching.group(actor, id);
    const members = await this.teaching.members([id]);
    const { assignments, list } = await this.insights.work([group], members, members.map((m) => m.studentId));
    const teacher = group.teacherId ? await this.db.getRepository(User).findOneBy({ id: group.teacherId }) : null;
    return {
      group: { id: group.id, name: group.name, teacherName: teacher?.fullName ?? null },
      assignments: await this.assignments.describe([...assignments].reverse()),
      students: list.map(({ student, cells, submissions }) => ({
        id: student.id,
        fullName: student.fullName,
        login: student.login,
        isActive: student.isActive,
        assigned: cells.length,
        done: cells.filter((c) => c.status === 'done' || c.status === 'late').length,
        missed: cells.filter((c) => c.status === 'missed').length,
        averagePercent: averageOf(cells.flatMap((c) => (c.attempt?.submittedAt ? [c.attempt] : []))),
        practiceCount: submissions.filter((s) => s.kind === 'practice').length,
        lastActivityAt: submissions.at(-1)?.submittedAt.toISOString() ?? null,
        cells: Object.fromEntries(cells.map((c) => [c.assignment.id, {
          status: c.status,
          percent: c.attempt?.submittedAt ? percent(c.attempt.score!, c.attempt.total!) : null,
        }])),
      })),
    };
  }

  /** O'quvchi sahifasi: barcha ishlari va oxirgi xatolari */
  @Get('students/:id/profile')
  async student(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<StudentProfileDto> {
    const { student, groups } = await this.teaching.student(actor, id);
    const members = await this.teaching.members(groups.map((g) => g.id));
    const { assignments, list } = await this.insights.work(groups, members, [id]);
    const { cells, submissions } = list[0];
    const tests = await this.results.titles([...submissions.map((s) => s.testId), ...assignments.map((a) => a.testId)]);
    const done = cells.filter((c) => c.status === 'done' || c.status === 'late');

    const items: StudentWorkItemDto[] = [
      ...cells.map((c): StudentWorkItemDto => ({
        title: tests.get(c.assignment.testId)!.title,
        kind: c.assignment.kind,
        status: c.status,
        score: c.attempt?.score ?? null,
        total: c.attempt?.total ?? null,
        date: (c.attempt?.submittedAt ?? c.assignment.dueAt ?? c.assignment.createdAt).toISOString(),
      })),
      ...submissions.filter((s) => s.kind === 'practice').map((s): StudentWorkItemDto => ({
        title: tests.get(s.testId)!.title,
        kind: 'practice',
        status: 'done',
        score: s.score,
        total: s.total,
        date: s.submittedAt.toISOString(),
      })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    const mistakes: MistakeDto[] = [];
    for (const submission of [...submissions].reverse()) {
      if (mistakes.length >= 20) break;
      // Ochiq imtihon javoblari bu sahifada ham chiqmaydi: hisobot chop etilib, tarqalishi mumkin
      const source = submission.kind === 'assignment' ? assignments.find((a) => a.id === submission.refId) : undefined;
      if (source && answersHidden(source)) continue;
      const answers = await this.results.answersOf(submission);
      questionsOf(tests.get(submission.testId)!.content).forEach((q, i) => {
        if (answers[i] === q.answer || mistakes.length >= 20) return;
        mistakes.push({
          testTitle: tests.get(submission.testId)!.title,
          prompt: q.prompt,
          chosen: answers[i] === null || answers[i] === undefined ? null : q.options[answers[i]!],
          correct: q.options[q.answer],
        });
      });
    }

    return {
      id: student.id,
      fullName: student.fullName,
      login: student.login,
      isActive: student.isActive,
      groups: groups.map((g) => g.name),
      done: done.length,
      missed: cells.filter((c) => c.status === 'missed').length,
      averagePercent: averageOf(submissions),
      practiceCount: submissions.filter((s) => s.kind === 'practice').length,
      streakDays: streakDays(new Set(submissions.map((s) => dayKey(s.submittedAt))), new Date()),
      lastActivityAt: submissions.at(-1)?.submittedAt.toISOString() ?? null,
      items: items.slice(0, 60),
      mistakes,
    };
  }

  /** Oylik reyting. Vazifa muddati (bo'lmasa berilgan kuni) qaysi oyga tushsa, o'sha oyga hisoblanadi. */
  @Get('reports/monthly')
  async monthly(@CurrentActor() actor: Actor, @Query() query: MonthlyQuery): Promise<MonthlyReportDto> {
    const groups = query.groupId ? [await this.teaching.group(actor, query.groupId)] : await this.teaching.groups(actor);
    const members = await this.teaching.members(groups.map((g) => g.id));
    const { assignments, list } = await this.insights.work(groups, members, [...new Set(members.map((m) => m.studentId))]);
    const inMonth = new Set(
      assignments.filter((a) => dayKey(a.dueAt ?? a.createdAt).startsWith(query.month)).map((a) => a.id),
    );
    const rows = list.map(({ student, cells, submissions }) => {
      const score = monthlyScore(cells.filter((c) => inMonth.has(c.assignment.id)));
      return {
        studentId: student.id,
        fullName: student.fullName,
        groups: groups.filter((g) => members.some((m) => m.groupId === g.id && m.studentId === student.id)).map((g) => g.name),
        examAverage: score.examAverage,
        homeworkAverage: score.homeworkAverage,
        completion: score.completion,
        done: score.done,
        counted: score.counted,
        practiceCount: submissions.filter((s) => s.kind === 'practice' && dayKey(s.submittedAt).startsWith(query.month)).length,
        rating: score.rating,
      };
    });
    rows.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.fullName.localeCompare(b.fullName));
    // Teng ballga teng o'rin
    let rank = 0;
    const ranked = rows.map((row, i) => {
      if (row.rating === null) return { ...row, rank: null };
      if (i === 0 || row.rating !== rows[i - 1].rating) rank = i + 1;
      return { ...row, rank };
    });
    const selected = assignments.filter((a) => inMonth.has(a.id));
    return {
      month: query.month,
      exams: selected.filter((a) => a.kind === 'exam').length,
      homeworks: selected.filter((a) => a.kind === 'homework').length,
      rows: ranked,
    };
  }
}
