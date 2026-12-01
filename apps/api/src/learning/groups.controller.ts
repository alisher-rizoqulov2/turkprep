import {
  Body, ConflictException, Controller, Delete, Get, HttpCode, NotFoundException, Param, ParseUUIDPipe, Patch, Post, Put,
} from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { ArrayMaxSize, ArrayUnique, IsArray, IsString, IsUUID, Matches, MaxLength, ValidateIf } from 'class-validator';
import { DataSource, EntityManager, In } from 'typeorm';
import type { GroupDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from '../auth/decorators';
import { isUniqueViolation } from '../common/db-errors';
import { Assignment, Group, GroupStudent } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { TeachingService } from './teaching.service';

class CreateGroupBody {
  @IsString() @Matches(/\S/) @MaxLength(80) name: string;
  @ValidateIf((_, v) => v !== undefined && v !== null) @IsUUID() teacherId?: string | null;
}
class UpdateGroupBody {
  @ValidateIf((_, v) => v !== undefined) @IsString() @Matches(/\S/) @MaxLength(80) name?: string;
  @ValidateIf((_, v) => v !== undefined && v !== null) @IsUUID() teacherId?: string | null;
}
class MembersBody {
  @IsArray() @ArrayMaxSize(500) @ArrayUnique() @IsUUID(undefined, { each: true }) studentIds: string[];
}

/** O'qituvchi faqat o'z guruhlari ro'yxatini ko'radi; o'zgartirish markaz admini uchun */
@Roles('center_admin')
@Controller('groups')
export class GroupsController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly teaching: TeachingService,
  ) {}

  private async find(em: EntityManager, actor: Actor, id: string): Promise<Group> {
    const group = await em.findOneBy(Group, { id, centerId: actor.user.centerId! });
    if (!group) throw new NotFoundException('Guruh topilmadi');
    return group;
  }

  private async assertTeacher(em: EntityManager, actor: Actor, teacherId: string | null | undefined): Promise<void> {
    if (!teacherId) return;
    const ok = await em.existsBy(User, { id: teacherId, centerId: actor.user.centerId!, role: 'teacher' });
    if (!ok) throw new NotFoundException("O'qituvchi topilmadi");
  }

  private async save(group: Group): Promise<Group> {
    try {
      return await this.db.getRepository(Group).save(group);
    } catch (e) {
      if (isUniqueViolation(e)) throw new ConflictException('Bunday nomli guruh bor');
      throw e;
    }
  }

  @Roles('center_admin', 'teacher')
  @Get()
  async list(@CurrentActor() actor: Actor): Promise<GroupDto[]> {
    const centerId = actor.user.centerId!;
    const groups = await this.teaching.groups(actor);
    if (!groups.length) return [];
    const members = await this.db.getRepository(GroupStudent).findBy({ groupId: In(groups.map((g) => g.id)) });
    const teachers = await this.db.getRepository(User).findBy({ centerId, role: 'teacher' });
    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      teacherId: g.teacherId,
      teacherName: teachers.find((t) => t.id === g.teacherId)?.fullName ?? null,
      studentIds: members.filter((m) => m.groupId === g.id).map((m) => m.studentId),
    }));
  }

  @Post()
  async create(@CurrentActor() actor: Actor, @Body() body: CreateGroupBody) {
    await this.assertTeacher(this.db.manager, actor, body.teacherId);
    const group = await this.save(this.db.getRepository(Group).create({
      centerId: actor.user.centerId!, name: body.name.trim(), teacherId: body.teacherId ?? null,
    }));
    return { id: group.id };
  }

  @Patch(':id') @HttpCode(204)
  async update(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: UpdateGroupBody) {
    const group = await this.find(this.db.manager, actor, id);
    await this.assertTeacher(this.db.manager, actor, body.teacherId);
    if (body.name !== undefined) group.name = body.name.trim();
    if (body.teacherId !== undefined) group.teacherId = body.teacherId;
    await this.save(group);
  }

  /** Guruh tarkibi to'liq almashtiriladi */
  @Put(':id/students') @HttpCode(204)
  async setStudents(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: MembersBody) {
    await this.db.transaction(async (em) => {
      await this.find(em, actor, id);
      const { studentIds } = body;
      if (studentIds.length) {
        const count = await em.countBy(User, { id: In(studentIds), centerId: actor.user.centerId!, role: 'student' });
        if (count !== studentIds.length) throw new NotFoundException("O'quvchi topilmadi");
      }
      const current = (await em.findBy(GroupStudent, { groupId: id })).map((m) => m.studentId);
      const removed = current.filter((s) => !studentIds.includes(s));
      const added = studentIds.filter((s) => !current.includes(s));
      if (removed.length) await em.delete(GroupStudent, { groupId: id, studentId: In(removed) });
      if (added.length) await em.insert(GroupStudent, added.map((studentId) => ({ groupId: id, studentId })));
    });
  }

  @Delete(':id') @HttpCode(204)
  async remove(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.find(this.db.manager, actor, id);
    if (await this.db.getRepository(Assignment).existsBy({ groupId: id })) {
      throw new ConflictException("Guruhda vazifalar bor, uni o'chirib bo'lmaydi");
    }
    await this.db.getRepository(Group).delete({ id });
  }
}
