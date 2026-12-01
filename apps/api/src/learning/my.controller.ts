import {
  Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException,
  Param, ParseUUIDPipe, Post,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import type { ExamDto, MyAssignmentDto, ReviewDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { Assignment, Attempt, GroupStudent, Test } from '../entities/learning.entities';
import { AnswersBody, parseAnswers } from './answers';
import { answersHidden, stateOf } from './progress';
import { MediaSigner } from './media-signer';
import { questionsOf, scoreOf, skillOf, toExam, toReview } from './scoring';

/** Vaqt tugaganda yuborilgan javob tarmoqda kechikishi mumkin */
const GRACE_MS = 60_000;

const endsAt = (attempt: Attempt, test: Test) => attempt.startedAt.getTime() + test.durationMin * 60_000;

/** Imtihon ochiq turganda faqat ball ko'rinadi, savol va javoblar yuborilmaydi */
function reviewFor(
  item: Assignment, test: Test, answers: (number | null)[], score: number, isLate: boolean, signer: MediaSigner,
): ReviewDto {
  const review = toReview(test.content, answers, score, isLate, signer.url);
  return answersHidden(item)
    ? { ...review, questions: [], listening: undefined, hiddenUntil: item.dueAt!.toISOString() }
    : review;
}

/** O'quvchining o'z vazifalari */
@Roles('student')
@Controller('my/assignments')
export class MyController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly signer: MediaSigner,
  ) {}

  private async myGroupIds(actor: Actor): Promise<string[]> {
    const rows = await this.db.getRepository(GroupStudent).findBy({ studentId: actor.user.id });
    return rows.map((r) => r.groupId);
  }

  /** Faqat o'z guruhiga berilgan vazifa; boshqasi "topilmadi" */
  private async find(actor: Actor, id: string): Promise<{ item: Assignment; test: Test }> {
    const groupIds = await this.myGroupIds(actor);
    const item = groupIds.length
      ? await this.db.getRepository(Assignment).findOneBy({ id, centerId: actor.user.centerId!, groupId: In(groupIds) })
      : null;
    if (!item) throw new NotFoundException('Vazifa topilmadi');
    const test = await this.db.getRepository(Test).findOneByOrFail({ id: item.testId });
    return { item, test };
  }

  @Get()
  async list(@CurrentActor() actor: Actor): Promise<MyAssignmentDto[]> {
    const groupIds = await this.myGroupIds(actor);
    if (!groupIds.length) return [];
    const items = await this.db.getRepository(Assignment).find({
      where: { groupId: In(groupIds), centerId: actor.user.centerId! }, order: { createdAt: 'DESC' },
    });
    if (!items.length) return [];
    const tests = await this.db.getRepository(Test).findBy({ id: In(items.map((a) => a.testId)) });
    const attempts = await this.db.getRepository(Attempt).findBy({ studentId: actor.user.id });
    return items.map((a) => {
      const test = tests.find((t) => t.id === a.testId)!;
      const attempt = attempts.find((t) => t.assignmentId === a.id);
      return {
        id: a.id,
        kind: a.kind,
        opensAt: a.opensAt?.toISOString() ?? null,
        isUpcoming: stateOf(a) === 'scheduled',
        title: test.title,
        skill: skillOf(test.content),
        level: test.level,
        durationMin: test.durationMin,
        questionCount: questionsOf(test.content).length,
        dueAt: a.dueAt?.toISOString() ?? null,
        status: !attempt ? 'new' : attempt.submittedAt ? 'done' : 'started',
        isOverdue: !attempt && !!a.dueAt && a.dueAt < new Date(),
        score: attempt?.score ?? null,
        total: attempt?.total ?? null,
      };
    });
  }

  /** Qayta chaqirilsa o'sha urinish davom etadi, vaqt qaytadan boshlanmaydi */
  @Post(':id/start') @HttpCode(200)
  async start(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<ExamDto> {
    const { item, test } = await this.find(actor, id);
    const repo = this.db.getRepository(Attempt);
    const key = { assignmentId: id, studentId: actor.user.id };
    let attempt = await repo.findOneBy(key);
    if (stateOf(item) === 'scheduled') throw new ForbiddenException('Hali boshlanmagan');
    if (!attempt) {
      if (item.dueAt && item.dueAt < new Date()) throw new ForbiddenException('Vazifa muddati tugagan');
      await repo.createQueryBuilder().insert().values({ ...key, startedAt: new Date() }).orIgnore().execute();
      attempt = await repo.findOneByOrFail(key);
    }
    if (attempt.submittedAt) throw new ConflictException('Bu test allaqachon topshirilgan');
    const secondsLeft = Math.max(0, Math.floor((endsAt(attempt, test) - Date.now()) / 1000));
    // Imtihonda audio ikki marta eshitiladi, uy vazifasida cheklovsiz
    return toExam(test.title, secondsLeft, test.content, this.signer.url, item.kind === 'exam' ? 2 : null);
  }

  @Post(':id/submit') @HttpCode(200)
  async submit(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AnswersBody,
  ): Promise<ReviewDto> {
    const { item, test } = await this.find(actor, id);
    const total = questionsOf(test.content).length;
    const answers = parseAnswers(body.answers, total);
    return this.db.transaction(async (em) => {
      const attempt = await em.findOne(Attempt, {
        where: { assignmentId: id, studentId: actor.user.id }, lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) throw new ConflictException('Test hali boshlanmagan');
      if (attempt.submittedAt) throw new ConflictException('Bu test allaqachon topshirilgan');
      const score = scoreOf(test.content, answers);
      const now = new Date();
      const isLate = now.getTime() > endsAt(attempt, test) + GRACE_MS;
      await em.update(Attempt, attempt.id, { answers, score, total, submittedAt: now, isLate });
      return reviewFor(item, test, answers, score, isLate, this.signer);
    });
  }

  @Get(':id/result')
  async result(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<ReviewDto> {
    const { item, test } = await this.find(actor, id);
    const attempt = await this.db.getRepository(Attempt).findOneBy({ assignmentId: id, studentId: actor.user.id });
    if (!attempt?.submittedAt) throw new NotFoundException('Natija hali yo\'q');
    return reviewFor(item, test, attempt.answers!, attempt.score!, attempt.isLate, this.signer);
  }
}
