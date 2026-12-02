import { Body, Controller, Get, Header, HttpCode, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsString, Matches, MaxLength } from 'class-validator';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, EntityManager, FindOptionsWhere } from 'typeorm';
import { Actor, CurrentActor, Public, Roles } from './auth/decorators';
import { Center } from './entities/center.entity';
import { SupportMessage, SupportThread } from './entities/support.entity';

class MessageBody {
  @IsString() @Matches(/\S/) @MaxLength(1000) text: string;
}

class StartBody extends MessageBody {
  @IsString() @Matches(/^[a-z0-9_-]{1,20}$/i) centerCode: string;
  @IsString() @Matches(/\S/) @MaxLength(80) login: string;
}

class GuestBody {
  @IsString() @Matches(/^[a-f0-9]{64}$/) token: string;
}

class GuestMessageBody extends MessageBody {
  @IsString() @Matches(/^[a-f0-9]{64}$/) token: string;
}

const digest = (token: string) => createHash('sha256').update(token).digest('hex');

@Controller('support')
export class SupportController {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 4 } })
  @Header('Cache-Control', 'no-store')
  @Post('guest')
  async start(@Body() body: StartBody) {
    const center = await this.db.getRepository(Center).findOneBy({ code: body.centerCode.toLowerCase(), isActive: true });
    if (!center) throw new NotFoundException('Markaz kodi topilmadi');
    const token = randomBytes(32).toString('hex');
    await this.db.transaction(async (em) => {
      const thread = await em.save(SupportThread, { centerId: center.id, login: body.login.trim(), guestHash: digest(token), updatedAt: new Date() });
      await em.insert(SupportMessage, { threadId: thread.id, text: body.text.trim(), fromAdmin: false });
    });
    return { token };
  }

  private async thread(em: EntityManager, where: FindOptionsWhere<SupportThread>) {
    const thread = await em.findOne(SupportThread, { where, lock: { mode: 'pessimistic_write' } });
    if (!thread) throw new NotFoundException('Suhbat topilmadi');
    return thread;
  }

  private async open(where: FindOptionsWhere<SupportThread>, admin: boolean) {
    return this.db.transaction(async (em) => {
      const thread = await this.thread(em, where);
      await em.update(SupportThread, thread.id, admin ? { adminUnread: false } : { guestUnread: false });
      const messages = await em.find(SupportMessage, { where: { threadId: thread.id }, order: { createdAt: 'DESC', id: 'DESC' }, take: 100 });
      return { messages: messages.reverse() };
    });
  }

  private async send(where: FindOptionsWhere<SupportThread>, text: string, fromAdmin: boolean) {
    await this.db.transaction(async (em) => {
      const thread = await this.thread(em, where);
      await em.insert(SupportMessage, { threadId: thread.id, text: text.trim(), fromAdmin });
      await em.update(SupportThread, thread.id, { updatedAt: new Date(), ...(fromAdmin ? { guestUnread: true } : { adminUnread: true }) });
    });
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @Header('Cache-Control', 'no-store')
  @Post('guest/status') @HttpCode(200)
  async status(@Body() body: GuestBody) {
    const found = await this.db.getRepository(SupportThread).findOneBy({ guestHash: digest(body.token) });
    if (!found) throw new NotFoundException('Suhbat topilmadi');
    return { unread: found.guestUnread };
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 60 } })
  @Header('Cache-Control', 'no-store')
  @Post('guest/read') @HttpCode(200)
  guestRead(@Body() body: GuestBody) {
    return this.open({ guestHash: digest(body.token) }, false);
  }

  @Public()
  @Throttle({ default: { ttl: 60_000, limit: 12 } })
  @Post('guest/message') @HttpCode(204)
  guestSend(@Body() body: GuestMessageBody) {
    return this.send({ guestHash: digest(body.token) }, body.text, false);
  }

  @Roles('center_admin')
  @Header('Cache-Control', 'no-store')
  @Get('threads')
  async list(@CurrentActor() actor: Actor) {
    return this.db.getRepository(SupportThread).find({
      select: { id: true, login: true, adminUnread: true, updatedAt: true },
      where: { centerId: actor.user.centerId! },
      order: { updatedAt: 'DESC' },
      take: 100,
    });
  }

  @Roles('center_admin')
  @Header('Cache-Control', 'no-store')
  @Post('threads/:id/read') @HttpCode(200)
  adminRead(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string) {
    return this.open({ id, centerId: actor.user.centerId! }, true);
  }

  @Roles('center_admin')
  @Post('threads/:id/message') @HttpCode(204)
  adminSend(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string, @Body() body: MessageBody) {
    return this.send({ id, centerId: actor.user.centerId! }, body.text, true);
  }
}
