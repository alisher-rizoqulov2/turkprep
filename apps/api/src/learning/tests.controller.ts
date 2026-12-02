import {
  BadRequestException, Body, ConflictException, Controller, Delete, ForbiddenException, Get, HttpCode, NotFoundException, Param,
  ParseUUIDPipe, Post, Put,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsDefined, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateNested,
} from 'class-validator';
import { DataSource, EntityManager, FindOptionsWhere, In, IsNull } from 'typeorm';
import type { TestDto, TestSummaryDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { Assignment, Test } from '../entities/learning.entities';
import { Media } from '../entities/media.entity';
import { PracticeAttempt } from '../entities/practice.entity';
import { questionsOf, skillOf } from './scoring';

const NOT_BLANK = /\S/;

class QuestionBody {
  @IsString() @Matches(NOT_BLANK, { message: "Savol matni bo'sh" }) @MaxLength(1000) prompt: string;
  @IsArray() @ArrayMinSize(2) @ArrayMaxSize(6) @IsString({ each: true })
  @Matches(NOT_BLANK, { each: true, message: "Variant bo'sh bo'lmasin" }) @MaxLength(500, { each: true })
  options: string[];
  @IsInt() @Min(0) @Max(5) answer: number;
  @IsOptional() @IsString() @MaxLength(2000) explanation?: string;
}
class PassageBody {
  @IsString() @Matches(NOT_BLANK, { message: "Matn sarlavhasi bo'sh" }) @MaxLength(200) title: string;
  @IsOptional() @IsUUID() audioId?: string;
  /** Okuma'da majburiy (checkAudio tekshiradi); Dinleme'da ixtiyoriy audio matni */
  @IsString() @MaxLength(20000) text: string;
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(40) @ValidateNested({ each: true }) @Type(() => QuestionBody)
  questions: QuestionBody[];
}
class WritingBody {
  @IsString() @Matches(NOT_BLANK, { message: "Yozma topshiriq matni bo'sh" }) @MaxLength(3000) prompt: string;
  @IsInt() @Min(1) @Max(1000) minWords: number;
}
class SpeakingBody {
  @IsString() @Matches(NOT_BLANK) @MaxLength(3000) prompt: string;
}
class ContentBody {
  /** Yozma topshiriqda bo'sh (checkShape tekshiradi) */
  @IsArray() @ArrayMaxSize(10) @ValidateNested({ each: true }) @Type(() => PassageBody)
  passages: PassageBody[];
  @IsOptional() @ValidateNested() @Type(() => SpeakingBody) speaking?: SpeakingBody;
  @IsOptional() @ValidateNested() @Type(() => WritingBody) writing?: WritingBody;
}
export class TestBody {
  @IsString() @Matches(NOT_BLANK) @MaxLength(160) title: string;
  @IsIn(['A1', 'A2', 'B1', 'B2', 'C1']) level: string;
  @IsInt() @Min(1) @Max(240) durationMin: number;
  @IsDefined() @ValidateNested() @Type(() => ContentBody) content: ContentBody;
}

/** Super admin umumiy bazani, markaz xodimi o'z markazi testlarini boshqaradi */
const scopeOf = (actor: Actor): FindOptionsWhere<Test> =>
  ({ centerId: actor.user.role === 'super_admin' ? IsNull() : actor.user.centerId! });

const canEdit = (actor: Actor, t: Test): boolean => {
  const { role, id, centerId } = actor.user;
  if (role === 'super_admin') return t.centerId === null;
  if (t.centerId !== centerId) return false;
  return role === 'center_admin' || t.createdBy === id;
};

const summary = (t: Test, assignmentCount: number, editable = false): TestSummaryDto => ({
  id: t.id,
  skill: skillOf(t.content),
  title: t.title,
  level: t.level,
  durationMin: t.durationMin,
  isPublished: t.isPublished,
  questionCount: questionsOf(t.content).length,
  assignmentCount,
  scope: t.centerId ? 'center' : 'global',
  canEdit: editable,
});

function checkAnswers(body: TestBody): void {
  const { passages, writing, speaking } = body.content;
  if (speaking && (writing || passages.length)) throw new BadRequestException('Konuşma alohida topshiriq bo‘lishi kerak');
  if (speaking) return;
  if (writing && passages.length) throw new BadRequestException("Yozma topshiriqda o'qish qismi bo'lmaydi");
  if (!writing && !passages.length) throw new BadRequestException('Testda kamida bitta qism bo\'lsin');
  questionsOf(body.content).forEach((q, i) => {
    if (q.answer >= q.options.length) throw new BadRequestException(`${i + 1}-savolda to'g'ri javob tanlanmagan`);
  });
}

/** Testlarni boshqarish. Markaz testi boshqa markazga ham, super adminga ham ko'rinmaydi. */
@Roles('super_admin', 'center_admin', 'teacher')
@Controller('admin/tests')
export class AdminTestsController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Test bitta turda bo'ladi, audiolar esa o'z doirasidan yoki umumiy bazadan */
  private async checkAudio(actor: Actor, body: TestBody): Promise<void> {
    const { passages } = body.content;
    if (passages.some((p) => !p.audioId && !NOT_BLANK.test(p.text))) throw new BadRequestException("O'qish matni bo'sh");
    const ids = passages.flatMap((p) => (p.audioId ? [p.audioId] : []));
    if (!ids.length) return;
    if (ids.length !== passages.length) throw new BadRequestException('Dinleme testining har bir qismida audio bo\'lishi kerak');
    const unique = [...new Set(ids)];
    const found = await this.db.getRepository(Media).findBy({ id: In(unique) });
    const allowed = found.filter((m) => m.centerId === null || m.centerId === actor.user.centerId);
    if (allowed.length !== unique.length) throw new BadRequestException('Audio topilmadi, uni qayta yuklang');
  }

  private async dto(actor: Actor, test: Test): Promise<TestDto> {
    const count = await this.db.getRepository(Assignment).countBy({ testId: test.id });
    return { ...summary(test, count, canEdit(actor, test)), content: test.content };
  }

  /** Qulf bilan: tekshiruv va o'zgartirish orasida vazifa berib qo'yilmaydi */
  private async lock(em: EntityManager, actor: Actor, id: string): Promise<Test> {
    const test = await em.findOne(Test, { where: { ...scopeOf(actor), id }, lock: { mode: 'pessimistic_write' } });
    if (!test) throw new NotFoundException('Test topilmadi');
    if (!canEdit(actor, test)) throw new ForbiddenException("Bu testni faqat muallifi yoki markaz admini o'zgartiradi");
    return test;
  }

  private async assertUnused(em: EntityManager, id: string): Promise<void> {
    if (await em.existsBy(Assignment, { testId: id })) {
      throw new ConflictException("Bu testga vazifa berilgan. O'zgartirish uchun nusxa oling");
    }
    if (await em.existsBy(PracticeAttempt, { testId: id })) {
      throw new ConflictException("Bu testni o'quvchilar mashq qilgan. O'zgartirish uchun nusxa oling");
    }
  }

  @Get()
  async list(@CurrentActor() actor: Actor): Promise<TestSummaryDto[]> {
    const tests = await this.db.getRepository(Test).find({ where: scopeOf(actor), order: { createdAt: 'DESC' } });
    return Promise.all(tests.map(async (t) =>
      summary(t, await this.db.getRepository(Assignment).countBy({ testId: t.id }), canEdit(actor, t))));
  }

  @Get(':id')
  async get(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    const test = await this.db.getRepository(Test).findOneBy({ ...scopeOf(actor), id });
    if (!test) throw new NotFoundException('Test topilmadi');
    return this.dto(actor, test);
  }

  @Post()
  async create(@CurrentActor() actor: Actor, @Body() body: TestBody) {
    checkAnswers(body);
    await this.checkAudio(actor, body);
    const repo = this.db.getRepository(Test);
    return this.dto(actor, await repo.save(repo.create({
      ...body, isPublished: false, centerId: actor.user.centerId, createdBy: actor.user.id,
    })));
  }

  @Put(':id')
  async replace(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: TestBody) {
    checkAnswers(body);
    await this.checkAudio(actor, body);
    const test = await this.db.transaction(async (em) => {
      const current = await this.lock(em, actor, id);
      if (current.isPublished) throw new ConflictException("E'lon qilingan testni avval qoralamaga qaytaring");
      Object.assign(current, body);
      return em.save(current);
    });
    return this.dto(actor, test);
  }

  @Post(':id/publish') @HttpCode(204)
  async publish(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.db.transaction(async (em) => {
      await this.lock(em, actor, id);
      await em.update(Test, id, { isPublished: true });
    });
  }

  @Post(':id/unpublish') @HttpCode(204)
  async unpublish(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.db.transaction(async (em) => {
      await this.lock(em, actor, id);
      await this.assertUnused(em, id);
      await em.update(Test, id, { isPublished: false });
    });
  }

  /** Nusxa o'z doirasida yaratiladi. Markaz umumiy bazadagi testdan ham nusxa olib moslashtira oladi. */
  @Post(':id/copy')
  async copy(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    const repo = this.db.getRepository(Test);
    const source = await repo.findOne({
      where: [{ ...scopeOf(actor), id }, { id, centerId: IsNull(), isPublished: true }],
    });
    if (!source) throw new NotFoundException('Test topilmadi');
    const { title, level, durationMin, content } = source;
    return this.dto(actor, await repo.save(repo.create({
      title: `${title.slice(0, 150)} (nusxa)`, level, durationMin, content, isPublished: false,
      centerId: actor.user.centerId, createdBy: actor.user.id,
    })));
  }

  @Delete(':id') @HttpCode(204)
  async remove(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.db.transaction(async (em) => {
      await this.lock(em, actor, id);
      await this.assertUnused(em, id);
      await em.delete(Test, id);
    });
  }
}

/** Vazifa berish mumkin bo'lgan testlar: umumiy baza va o'z markazining e'lon qilinganlari */
@Roles('center_admin', 'teacher')
@Controller('library')
export class LibraryController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private visible(actor: Actor, extra: FindOptionsWhere<Test> = {}): FindOptionsWhere<Test>[] {
    return [
      { ...extra, isPublished: true, centerId: IsNull() },
      { ...extra, isPublished: true, centerId: actor.user.centerId! },
    ];
  }

  @Get()
  async list(@CurrentActor() actor: Actor): Promise<TestSummaryDto[]> {
    const tests = await this.db.getRepository(Test).find({ where: this.visible(actor), order: { createdAt: 'DESC' } });
    return tests.map((t) => summary(t, 0));
  }

  @Get(':id')
  async get(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<TestDto> {
    const test = await this.db.getRepository(Test).findOne({ where: this.visible(actor, { id }) });
    if (!test) throw new NotFoundException('Test topilmadi');
    return { ...summary(test, 0), content: test.content };
  }
}
