import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException,
  Param, ParseUUIDPipe, Post, Put, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { audioMime, MAX_AUDIO_BYTES } from './media.controller';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsString, MaxLength } from 'class-validator';
import { DataSource, In, IsNull } from 'typeorm';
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

export const MAX_ESSAY = 10_000;

class EssayBody {
  @IsString() @MaxLength(MAX_ESSAY, { message: `Matn ${MAX_ESSAY} belgidan oshmasin` }) text: string;
}

function essayReview(item: Assignment, test: Test, attempt: Attempt): ReviewDto {
  const hidden = answersHidden(item);
  const graded = !hidden && attempt.score !== null;
  return {
    ...(hidden ? { hiddenUntil: item.dueAt!.toISOString() } : {}),
    score: graded ? attempt.score! : 0,
    total: 100,
    isLate: attempt.isLate,
    questions: [],
    writing: {
      prompt: test.content.writing!.prompt,
      text: attempt.essay ?? '',
      graded,
      feedback: graded ? attempt.feedback : null,
    },
  };
}

function speakingReview(item: Assignment, attempt: Attempt): ReviewDto {
  const hidden = answersHidden(item);
  const graded = !hidden && attempt.score !== null;
  return {
    ...(hidden ? { hiddenUntil: item.dueAt!.toISOString() } : {}),
    score: graded ? attempt.score! : 0,
    total: 100,
    isLate: attempt.isLate,
    questions: [],
    speaking: { graded, feedback: graded ? attempt.feedback : null },
  };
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
    const exam = toExam(test.title, secondsLeft, test.content, this.signer.url, item.kind === 'exam' ? 2 : null);
    const { writing, speaking } = test.content;
    if (speaking) return { ...exam, speaking };
    return writing ? { ...exam, writing: { ...writing, draft: attempt.essay ?? '' } } : exam;
  }

  /** Yozilayotgan matn serverda saqlanadi: ilova yopilsa yoki telefon almashsa ham yo'qolmaydi */
  @Put(':id/draft') @HttpCode(204)
  async draft(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EssayBody,
  ): Promise<void> {
    const { test } = await this.find(actor, id);
    if (!test.content.writing) throw new BadRequestException('Bu yozma topshiriq emas');
    const updated = await this.db.getRepository(Attempt).update(
      { assignmentId: id, studentId: actor.user.id, submittedAt: IsNull() },
      { essay: body.text },
    );
    if (!updated.affected) throw new ConflictException('Ochiq urinish yo\'q');
  }

  @Post(':id/essay') @HttpCode(200)
  async submitEssay(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: EssayBody,
  ): Promise<ReviewDto> {
    const { item, test } = await this.find(actor, id);
    if (!test.content.writing) throw new BadRequestException('Bu yozma topshiriq emas');
    return this.db.transaction(async (em) => {
      const attempt = await em.findOne(Attempt, {
        where: { assignmentId: id, studentId: actor.user.id }, lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) throw new ConflictException('Test hali boshlanmagan');
      if (attempt.submittedAt) throw new ConflictException('Bu test allaqachon topshirilgan');
      const now = new Date();
      const isLate = now.getTime() > endsAt(attempt, test) + GRACE_MS;
      await em.update(Attempt, attempt.id, { essay: body.text, submittedAt: now, isLate });
      return essayReview(item, test, { ...attempt, essay: body.text, isLate });
    });
  }

  @Post(':id/speaking') @HttpCode(200)
  @UseInterceptors(FileInterceptor('audio', { limits: { fileSize: MAX_AUDIO_BYTES, files: 1, fields: 0 } }))
  async submitSpeaking(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file?: { buffer: Buffer },
  ): Promise<ReviewDto> {
    const { item, test } = await this.find(actor, id);
    if (!test.content.speaking) throw new BadRequestException('Bu Konuşma topshirig‘i emas');
    if (!file || audioMime(file.buffer) !== 'audio/mp4') throw new BadRequestException('M4A ovoz yozuvini yuboring');
    return this.db.transaction(async (em) => {
      const attempt = await em.findOne(Attempt, {
        where: { assignmentId: id, studentId: actor.user.id }, lock: { mode: 'pessimistic_write' },
      });
      if (!attempt) throw new ConflictException('Test hali boshlanmagan');
      if (attempt.submittedAt) return speakingReview(item, attempt);
      const now = new Date();
      const isLate = now.getTime() > endsAt(attempt, test) + GRACE_MS || (!!item.dueAt && now > item.dueAt);
      await em.update(Attempt, attempt.id, { spokenAudio: file.buffer, submittedAt: now, isLate });
      return speakingReview(item, { ...attempt, isLate });
    });
  }

  @Post(':id/submit') @HttpCode(200)
  async submit(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AnswersBody,
  ): Promise<ReviewDto> {
    const { item, test } = await this.find(actor, id);
    if (test.content.writing) throw new BadRequestException('Bu yozma topshiriq: matn yuboring');
    if (test.content.speaking) throw new BadRequestException('Ovozli javob yuboring');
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
    if (test.content.speaking) return speakingReview(item, attempt);
    if (test.content.writing) return essayReview(item, test, attempt);
    return reviewFor(item, test, attempt.answers!, attempt.score!, attempt.isLate, this.signer);
  }
}
