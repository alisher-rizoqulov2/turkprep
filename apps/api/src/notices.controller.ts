import { Body, Controller, Get, HttpCode, NotFoundException, Post } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsString, Matches, MaxLength } from 'class-validator';
import { DataSource } from 'typeorm';
import type { NoticeDto } from '@turkprep/shared';
import { Actor, CurrentActor, Roles } from './auth/decorators';
import { Assignment } from './entities/learning.entities';
import { CenterAnnouncement, StudentNoticeRead } from './entities/notices.entity';

class AnnouncementBody {
  @IsString() @Matches(/\S/) @MaxLength(120) title: string;
  @IsString() @Matches(/\S/) @MaxLength(1500) text: string;
}

class ReadBody {
  @IsString() @Matches(/^(announcement|open|due):[a-f0-9-]{36}$/) key: string;
}

@Controller('notices')
export class NoticesController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  @Roles('center_admin')
  @Get('center')
  center(@CurrentActor() actor: Actor) {
    return this.db.getRepository(CenterAnnouncement).find({
      where: { centerId: actor.user.centerId! }, order: { createdAt: 'DESC' }, take: 100,
    });
  }

  @Roles('center_admin')
  @Post('center')
  publish(@CurrentActor() actor: Actor, @Body() body: AnnouncementBody) {
    return this.db.getRepository(CenterAnnouncement).save({
      centerId: actor.user.centerId!, title: body.title.trim(), text: body.text.trim(),
    });
  }

  @Roles('student')
  @Get('mine')
  async mine(@CurrentActor() actor: Actor): Promise<NoticeDto[]> {
    const student = actor.user.id;
    const center = actor.user.centerId!;
    const now = new Date();
    const ahead = new Date(now.getTime() + 3 * 60 * 60 * 1000);
    const [announcements, reminders, reads] = await Promise.all([
      this.db.getRepository(CenterAnnouncement).find({ where: { centerId: center }, order: { createdAt: 'DESC' }, take: 100 }),
      this.db.getRepository(Assignment).query<Array<{ id: string; title: string; kind: 'exam' | 'homework'; opens_at: Date | null; due_at: Date | null }>>(
        `select a.id, t.title, a.kind, a.opens_at, a.due_at
        from assignments a
        join group_students m on m.group_id = a.group_id and m.student_id = $1
        join tests t on t.id = a.test_id
        where a.center_id = $2
          and not exists (select 1 from attempts r where r.assignment_id = a.id and r.student_id = $1 and r.submitted_at is not null)
          and ((a.kind = 'exam' and a.opens_at > $3 and a.opens_at <= $4)
            or ((a.opens_at is null or a.opens_at <= $3) and a.due_at > $3 and a.due_at <= $4))
        order by coalesce(a.due_at, a.opens_at)
        limit 100`,
        [student, center, now, ahead],
      ),
      this.db.getRepository(StudentNoticeRead).findBy({ studentId: student }),
    ]);
    const read = new Set(reads.map((item) => item.noticeKey));
    const result: NoticeDto[] = reminders.map((assignment) => {
      const opens = !!assignment.opens_at && assignment.opens_at > now;
      const key = (opens ? 'open:' : 'due:') + assignment.id;
      return {
        key,
        title: opens ? 'Imtihon yaqin' : assignment.kind === 'exam' ? 'Imtihon muddati yaqin' : 'Vazifa muddati yaqin',
        text: assignment.title,
        date: (opens ? assignment.opens_at! : assignment.due_at!).toISOString(),
        read: read.has(key),
      };
    });
    return [...result, ...announcements.map((item) => {
      const key = 'announcement:' + item.id;
      return { key, title: item.title, text: item.text, date: item.createdAt.toISOString(), read: read.has(key) };
    })];
  }

  @Roles('student')
  @Post('mine/read') @HttpCode(204)
  async markRead(@CurrentActor() actor: Actor, @Body() body: ReadBody): Promise<void> {
    if (!(await this.mine(actor)).some((notice) => notice.key === body.key)) throw new NotFoundException();
    await this.db.getRepository(StudentNoticeRead).createQueryBuilder().insert()
      .values({ studentId: actor.user.id, noticeKey: body.key }).orIgnore().execute();
  }
}
