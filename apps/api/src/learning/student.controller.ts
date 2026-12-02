import {
  Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe,
  Post, Query,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsIn, IsOptional } from 'class-validator';
import { DataSource, In, IsNull, Not } from 'typeorm';
import type { ExamDto, LeaderboardDto, OverviewDto, PracticeItemDto, ReviewDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { Assignment, Attempt, GroupStudent, Test } from '../entities/learning.entities';
import { PracticeAttempt } from '../entities/practice.entity';
import { User } from '../entities/user.entity';
import { AnswersBody, parseAnswers } from './answers';
import { ResultsService, scoringSubmissions, xpOf } from './results.service';
import { MediaSigner } from './media-signer';
import { meanPercent, percent, questionsOf, scoreOf, skillOf, toExam, toReview } from './scoring';
import { dayKey, monthStart, streakDays, WEEKLY_GOAL, weekStart } from './stats';

class LeaderboardQuery {
  @IsOptional() @IsIn(['week', 'month', 'all']) period?: 'week' | 'month' | 'all';
}

/** "Ali Valiyev" -> "Ali V." Reytingda to'liq familiya ko'rsatilmaydi */
const shortName = (full: string) => {
  const [first, second] = full.trim().split(/\s+/);
  return second ? `${first} ${second[0].toUpperCase()}.` : first;
};

@Roles('student')
@Controller('my')
export class StudentController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly results: ResultsService,
    private readonly signer: MediaSigner,
  ) {}

  /**
   * O'quvchiga hali topshirilishi kerak bo'lgan vazifa sifatida berilgan testlar.
   * Ular mashqda yopiq, aks holda javoblarni oldindan ko'rib olish mumkin bo'lardi.
   * Muddati o'tib, boshlanmagan vazifani endi baribir topshirib bo'lmaydi, u yopmaydi.
   */
  private async lockedTestIds(actor: Actor): Promise<Set<string>> {
    const memberships = await this.db.getRepository(GroupStudent).findBy({ studentId: actor.user.id });
    if (!memberships.length) return new Set();
    const assignments = await this.db.getRepository(Assignment).findBy({
      groupId: In(memberships.map((m) => m.groupId)), centerId: actor.user.centerId!,
    });
    const attempts = await this.db.getRepository(Attempt).findBy({ studentId: actor.user.id });
    const now = new Date();
    return new Set(assignments.filter((a) => {
      // Imtihon yopilguncha, topshirgan bo'lsa ham: mashqda javoblar ko'rinib qolardi
      if (a.kind === 'exam' && a.dueAt && a.dueAt >= now) return true;
      const attempt = attempts.find((t) => t.assignmentId === a.id);
      if (attempt) return !attempt.submittedAt;
      return !a.dueAt || a.dueAt >= now;
    }).map((a) => a.testId));
  }

  private async openTest(actor: Actor, testId: string): Promise<Test> {
    // Markazning o'z testlari (imtihonlar) erkin mashqqa chiqmaydi
    const test = await this.db.getRepository(Test).findOneBy({ id: testId, isPublished: true, centerId: IsNull() });
    // Yozma ishni o'qituvchi tekshiradi, shuning uchun u faqat vazifa sifatida ishlanadi
    if (!test || test.content.writing || test.content.speaking) throw new NotFoundException('Test topilmadi');
    if ((await this.lockedTestIds(actor)).has(testId)) {
      throw new ForbiddenException('Bu test sizga vazifa qilib berilgan. Avval vazifani topshiring');
    }
    return test;
  }

  @Get('practice')
  async practice(@CurrentActor() actor: Actor): Promise<PracticeItemDto[]> {
    const tests = (await this.db.getRepository(Test).find({
      where: { isPublished: true, centerId: IsNull() }, order: { createdAt: 'DESC' },
    })).filter((t) => !t.content.writing && !t.content.speaking);
    const locked = await this.lockedTestIds(actor);
    const mine = await this.db.getRepository(PracticeAttempt).findBy({ studentId: actor.user.id });
    return tests.map((t) => {
      const attempts = mine.filter((a) => a.testId === t.id);
      const done = attempts.filter((a) => a.submittedAt);
      const scores = done.map((a) => percent(a.score!, a.total!)!);
      return {
        testId: t.id,
        skill: skillOf(t.content),
        title: t.title,
        level: t.level,
        durationMin: t.durationMin,
        questionCount: questionsOf(t.content).length,
        status: locked.has(t.id) ? 'locked'
          : attempts.some((a) => !a.submittedAt) ? 'started'
          : done.length ? 'done' : 'new',
        attempts: done.length,
        bestPercent: scores.length ? Math.max(...scores) : null,
      };
    });
  }

  /** Tugallanmagan urinish bo'lsa davom etadi; mashqda vaqt tugasa yangisi boshlanadi */
  @Post('practice/:testId/start') @HttpCode(200)
  async start(@CurrentActor() actor: Actor, @Param('testId', ParseUUIDPipe) testId: string): Promise<ExamDto> {
    const test = await this.openTest(actor, testId);
    const repo = this.db.getRepository(PracticeAttempt);
    const open = { testId, studentId: actor.user.id, submittedAt: IsNull() };
    const durationMs = test.durationMin * 60_000;
    let attempt = await repo.findOneBy(open);
    if (attempt && attempt.startedAt.getTime() + durationMs <= Date.now()) {
      await repo.delete({ id: attempt.id });
      attempt = null;
    }
    if (!attempt) {
      await repo.createQueryBuilder().insert()
        .values({ testId, studentId: actor.user.id, startedAt: new Date() }).orIgnore().execute();
      attempt = await repo.findOneByOrFail(open);
    }
    const secondsLeft = Math.max(0, Math.floor((attempt.startedAt.getTime() + durationMs - Date.now()) / 1000));
    return toExam(test.title, secondsLeft, test.content, this.signer.url, null);
  }

  @Post('practice/:testId/submit') @HttpCode(200)
  async submit(
    @CurrentActor() actor: Actor,
    @Param('testId', ParseUUIDPipe) testId: string,
    @Body() body: AnswersBody,
  ): Promise<ReviewDto> {
    const test = await this.openTest(actor, testId);
    const total = questionsOf(test.content).length;
    const answers = parseAnswers(body.answers, total);
    const score = scoreOf(test.content, answers);
    const updated = await this.db.getRepository(PracticeAttempt).update(
      { testId, studentId: actor.user.id, submittedAt: IsNull() },
      { answers, score, total, submittedAt: new Date() },
    );
    if (!updated.affected) throw new ConflictException('Ochiq urinish yo\'q');
    return toReview(test.content, answers, score, false, this.signer.url);
  }

  /** Oxirgi topshirilgan mashq tahlili */
  @Get('practice/:testId/result')
  async result(@CurrentActor() actor: Actor, @Param('testId', ParseUUIDPipe) testId: string): Promise<ReviewDto> {
    const test = await this.openTest(actor, testId);
    const last = await this.db.getRepository(PracticeAttempt).findOne({
      where: { testId, studentId: actor.user.id, submittedAt: Not(IsNull()) }, order: { submittedAt: 'DESC' },
    });
    if (!last) throw new NotFoundException('Natija hali yo\'q');
    return toReview(test.content, last.answers!, last.score!, false, this.signer.url);
  }

  /** Reytingdagi o'quvchilar: faqat so'rov egasining markazi */
  private async ranking(actor: Actor, since: Date | null) {
    const students = await this.db.getRepository(User).findBy({
      centerId: actor.user.centerId!, role: 'student', isActive: true,
    });
    const scoring = scoringSubmissions(await this.results.submissions(students.map((s) => s.id)))
      .filter((s) => !since || s.submittedAt >= since);
    return students
      .map((student) => {
        const own = scoring.filter((s) => s.studentId === student.id);
        return { student, xp: xpOf(own), tests: own.length };
      })
      .filter((row) => row.tests > 0 || row.student.id === actor.user.id)
      .sort((a, b) => b.xp - a.xp || a.student.fullName.localeCompare(b.student.fullName))
      .map((row, index) => ({
        rank: index + 1,
        name: shortName(row.student.fullName),
        xp: row.xp,
        tests: row.tests,
        isMe: row.student.id === actor.user.id,
      }));
  }

  @Get('leaderboard')
  async leaderboard(@CurrentActor() actor: Actor, @Query() query: LeaderboardQuery): Promise<LeaderboardDto> {
    const now = new Date();
    const period = query.period ?? 'week';
    const since = period === 'week' ? weekStart(now) : period === 'month' ? monthStart(now) : null;
    const rows = await this.ranking(actor, since);
    return { period, rows: rows.slice(0, 50), me: rows.find((r) => r.isMe)! };
  }

  @Get('overview')
  async overview(@CurrentActor() actor: Actor): Promise<OverviewDto> {
    const now = new Date();
    const all = await this.results.submissions([actor.user.id]);
    const tests = await this.results.titles(all.map((s) => s.testId));
    const days = new Set(all.map((s) => dayKey(s.submittedAt)));
    const monday = weekStart(now);
    return {
      completed: all.length,
      averagePercent: meanPercent(all),
      xp: xpOf(scoringSubmissions(all)),
      streakDays: streakDays(days, now),
      weekCompleted: all.filter((s) => s.submittedAt >= monday).length,
      weekGoal: WEEKLY_GOAL,
      today: dayKey(now),
      activeDays: [...days],
      history: [...all].reverse().slice(0, 50).map((s) => ({
        kind: s.kind,
        skill: skillOf(tests.get(s.testId)!.content),
        refId: s.refId,
        title: tests.get(s.testId)!.title,
        level: tests.get(s.testId)!.level,
        score: s.score,
        total: s.total,
        submittedAt: s.submittedAt.toISOString(),
      })),
    };
  }
}
