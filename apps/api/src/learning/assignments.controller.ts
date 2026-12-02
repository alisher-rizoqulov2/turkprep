import {
  BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post, Put,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsIn, IsInt, IsISO8601, IsString, IsUUID, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { DataSource, In, IsNull } from 'typeorm';
import type { AssignmentDto, EssayDto, ResultRowDto, ResultsDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { isUniqueViolation } from '../common/db-errors';
import { Assignment, Attempt, GroupStudent, Test } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { AssignmentsService } from './assignments.service';
import { percent, questionsOf } from './scoring';
import { TeachingService } from './teaching.service';

class CreateAssignmentBody {
  @IsUUID() testId: string;
  @IsUUID() groupId: string;
  @ValidateIf((_, v) => v !== undefined) @IsIn(['homework', 'exam']) kind?: 'homework' | 'exam';
  @ValidateIf((_, v) => v !== undefined && v !== null) @IsISO8601({ strict: true }) opensAt?: string | null;
  @ValidateIf((_, v) => v !== undefined && v !== null) @IsISO8601({ strict: true }) dueAt?: string | null;
}

class GradeBody {
  @IsInt() @Min(0) @Max(100) grade: number;
  @IsString() @MaxLength(3000) feedback: string;
}

@Roles('center_admin', 'teacher')
@Controller('assignments')
export class AssignmentsController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly assignments: AssignmentsService,
    private readonly teaching: TeachingService,
  ) {}

  /** O'qituvchi faqat o'z guruhidagi vazifani ko'radi */
  private async find(actor: Actor, id: string): Promise<Assignment> {
    const item = await this.db.getRepository(Assignment).findOneBy({ id, centerId: actor.user.centerId! });
    if (!item) throw new NotFoundException('Vazifa topilmadi');
    const visible = await this.teaching.groups(actor);
    if (!visible.some((g) => g.id === item.groupId)) throw new NotFoundException('Vazifa topilmadi');
    return item;
  }

  @Get()
  async list(@CurrentActor() actor: Actor): Promise<AssignmentDto[]> {
    const groupIds = (await this.teaching.groups(actor)).map((g) => g.id);
    if (!groupIds.length) return [];
    return this.assignments.describe(await this.db.getRepository(Assignment).find({
      where: { centerId: actor.user.centerId!, groupId: In(groupIds) }, order: { createdAt: 'DESC' },
    }));
  }

  @Post()
  async create(@CurrentActor() actor: Actor, @Body() body: CreateAssignmentBody) {
    const centerId = actor.user.centerId!;
    await this.teaching.group(actor, body.groupId);
    const kind = body.kind ?? 'homework';
    const opensAt = body.opensAt ? new Date(body.opensAt) : null;
    const dueAt = body.dueAt ? new Date(body.dueAt) : null;
    if (kind === 'exam' && !dueAt) throw new BadRequestException('Imtihon uchun tugash vaqti shart');
    if (kind === 'exam' && dueAt! <= new Date()) throw new BadRequestException("Imtihon tugash vaqti o'tib ketgan");
    if (opensAt && dueAt && opensAt >= dueAt) throw new BadRequestException("Boshlanish vaqti tugashdan oldin bo'lsin");
    try {
      return await this.db.transaction(async (em) => {
        // Qulf: shu paytda test qoralamaga qaytarilmaydi
        const test = await em.findOne(Test, {
          where: [
            { id: body.testId, isPublished: true, centerId: IsNull() },
            { id: body.testId, isPublished: true, centerId },
          ],
          lock: { mode: 'pessimistic_read' },
        });
        if (!test) throw new NotFoundException('Test topilmadi');
        const saved = await em.save(Assignment, em.create(Assignment, {
          centerId, testId: test.id, groupId: body.groupId, kind, opensAt, dueAt,
        }));
        return { id: saved.id };
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('Bu test shu guruhga allaqachon berilgan');
      throw e;
    }
  }

  @Delete(':id') @HttpCode(204)
  async remove(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.find(actor, id);
    if (await this.db.getRepository(Attempt).existsBy({ assignmentId: id })) {
      throw new ConflictException("O'quvchilar ishlay boshlagan vazifani o'chirib bo'lmaydi");
    }
    await this.db.getRepository(Assignment).delete({ id });
  }

  /** Faqat o'z guruhidagi va topshirilgan yozma ish */
  private async essayOf(actor: Actor, id: string, studentId: string) {
    const item = await this.find(actor, id);
    const test = await this.db.getRepository(Test).findOneByOrFail({ id: item.testId });
    const attempt = await this.db.getRepository(Attempt).findOneBy({ assignmentId: id, studentId });
    if (!test.content.writing || !attempt?.submittedAt) throw new NotFoundException('Yozma ish topilmadi');
    return { task: test.content.writing, attempt };
  }

  @Get(':id/essays/:studentId')
  async essay(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ): Promise<EssayDto> {
    const { task, attempt } = await this.essayOf(actor, id, studentId);
    const student = await this.db.getRepository(User).findOneByOrFail({ id: studentId, centerId: actor.user.centerId! });
    return {
      studentId,
      fullName: student.fullName,
      prompt: task.prompt,
      minWords: task.minWords,
      text: attempt.essay ?? '',
      submittedAt: attempt.submittedAt!.toISOString(),
      isLate: attempt.isLate,
      grade: attempt.score,
      feedback: attempt.feedback,
    };
  }

  /** Bahoni keyin o'zgartirish ham mumkin */
  @Put(':id/essays/:studentId') @HttpCode(204)
  async grade(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() body: GradeBody,
  ): Promise<void> {
    const { attempt } = await this.essayOf(actor, id, studentId);
    await this.db.getRepository(Attempt).update(attempt.id, {
      score: body.grade, total: 100, feedback: body.feedback.trim() || null,
      gradedAt: new Date(), gradedBy: actor.user.id,
    });
  }

  @Get(':id/speaking/:studentId')
  async speaking(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const item = await this.find(actor, id);
    const test = await this.db.getRepository(Test).findOneByOrFail({ id: item.testId });
    if (!test.content.speaking) throw new NotFoundException('Konuşma topshirig‘i topilmadi');
    const attempt = await this.db.getRepository(Attempt).createQueryBuilder('a')
      .addSelect('a.spokenAudio').where({ assignmentId: id, studentId }).getOne();
    if (!attempt?.submittedAt || !attempt.spokenAudio) throw new NotFoundException('Ovozli javob topilmadi');
    return {
      prompt: test.content.speaking.prompt,
      audio: attempt.spokenAudio.toString('base64'),
      grade: attempt.score,
      feedback: attempt.feedback,
    };
  }

  @Put(':id/speaking/:studentId') @HttpCode(204)
  async gradeSpeaking(
    @CurrentActor() actor: Actor,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() body: GradeBody,
  ): Promise<void> {
    const item = await this.find(actor, id);
    const test = await this.db.getRepository(Test).findOneByOrFail({ id: item.testId });
    const attempt = await this.db.getRepository(Attempt).findOneBy({ assignmentId: id, studentId });
    if (!test.content.speaking || !attempt?.submittedAt) throw new NotFoundException('Ovozli javob topilmadi');
    await this.db.getRepository(Attempt).update(attempt.id, {
      score: body.grade, total: 100, feedback: body.feedback.trim() || null,
      gradedAt: new Date(), gradedBy: actor.user.id,
    });
  }

  @Get(':id/results')
  async results(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<ResultsDto> {
    const item = await this.find(actor, id);
    const [assignment] = await this.assignments.describe([item]);
    const test = await this.db.getRepository(Test).findOneByOrFail({ id: item.testId });
    const members = await this.db.getRepository(GroupStudent).findBy({ groupId: item.groupId });
    const attempts = await this.db.getRepository(Attempt).findBy({ assignmentId: id });
    const ids = [...new Set([...members.map((m) => m.studentId), ...attempts.map((a) => a.studentId)])];
    const students = ids.length
      ? await this.db.getRepository(User).find({
          where: { id: In(ids), centerId: actor.user.centerId! }, order: { fullName: 'ASC' },
        })
      : [];
    const rows: ResultRowDto[] = students.map((s) => {
      const attempt = attempts.find((a) => a.studentId === s.id);
      return {
        studentId: s.id,
        fullName: s.fullName,
        login: s.login,
        status: !attempt ? 'new' : attempt.submittedAt ? 'done' : 'started',
        needsReview: !!attempt?.submittedAt && attempt.score === null,
        score: attempt?.score ?? null,
        total: attempt?.total ?? null,
        submittedAt: attempt?.submittedAt?.toISOString() ?? null,
        isLate: attempt?.isLate ?? false,
      };
    });
    const done = attempts.filter((a) => a.submittedAt);
    const questions = questionsOf(test.content).map((q, i) => ({
      prompt: q.prompt,
      correctPercent: percent(done.filter((a) => a.answers?.[i] === q.answer).length, done.length),
    }));
    return { assignment, rows, questions };
  }
}
