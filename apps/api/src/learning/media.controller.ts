import {
  BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe,
  Post, Query, Req, Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { InjectDataSource } from '@nestjs/typeorm';
import { IsString, Matches, MaxLength } from 'class-validator';
import type { Request, Response } from 'express';
import { DataSource, IsNull } from 'typeorm';
import { Actor, CurrentActor, Public, Roles } from '../auth/decorators';
import { Media } from '../entities/media.entity';
import { MediaSigner } from './media-signer';
import { MAX_SPEECH_CHARS, SpeechService } from './speech.service';

export const MAX_AUDIO_BYTES = 3 * 1024 * 1024;
/** Server diski kichik: har bir markaz va umumiy baza uchun chegara */
const QUOTA_BYTES = 60 * 1024 * 1024;

/** Fayl turi nomiga yoki sarlavhaga emas, ichidagi baytlarga qarab aniqlanadi */
export function audioMime(data: Buffer): 'audio/mpeg' | 'audio/mp4' | null {
  if (data.length < 128) return null;
  if (data.subarray(0, 3).toString('latin1') === 'ID3') return 'audio/mpeg';
  if (data[0] === 0xff && (data[1] & 0xe0) === 0xe0 && (data[1] & 0x06) !== 0) return 'audio/mpeg';
  if (data.subarray(4, 8).toString('latin1') === 'ftyp') return 'audio/mp4';
  return null;
}

class SpeechBody {
  @IsString() @Matches(/\S/, { message: 'Avval matnni yozing' })
  @MaxLength(MAX_SPEECH_CHARS, { message: `Matn ${MAX_SPEECH_CHARS} belgidan oshmasin` })
  text: string;
}

@Controller('media')
export class MediaController {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly signer: MediaSigner,
    private readonly speech: SpeechService,
  ) {}

  @Roles('super_admin', 'center_admin', 'teacher')
  @Post()
  async upload(@CurrentActor() actor: Actor, @Req() req: Request): Promise<{ id: string; size: number }> {
    const data: unknown = req.body;
    if (!Buffer.isBuffer(data)) throw new BadRequestException('MP3 yoki M4A fayl yuboring');
    const mime = audioMime(data);
    if (!mime) throw new BadRequestException("Fayl MP3 yoki M4A audio emas");
    return this.store(actor, mime, data);
  }

  /** O'qituvchi yozgan turkcha matndan audio */
  @Roles('super_admin', 'center_admin', 'teacher')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('speech')
  async generate(@CurrentActor() actor: Actor, @Body() body: SpeechBody): Promise<{ id: string; size: number }> {
    const data = await this.speech.synthesize(body.text.trim());
    const mime = audioMime(data);
    if (!mime || data.length > MAX_AUDIO_BYTES) throw new BadRequestException('Audio juda uzun chiqdi. Matnni qisqartiring');
    return this.store(actor, mime, data);
  }

  private async store(actor: Actor, mime: string, data: Buffer): Promise<{ id: string; size: number }> {
    const centerId = actor.user.centerId;
    const repo = this.db.getRepository(Media);
    const used = (await repo.sum('size', { centerId: centerId ?? IsNull() })) ?? 0;
    if (used + data.length > QUOTA_BYTES) throw new ConflictException("Audio uchun ajratilgan joy to'lgan");
    const saved = await repo.save(repo.create({ centerId, createdBy: actor.user.id, mime, size: data.length, data }));
    return { id: saved.id, size: saved.size };
  }

  /** Panelda tinglab ko'rish: o'z markazi audiosi yoki umumiy bazadagisi */
  @Roles('super_admin', 'center_admin', 'teacher')
  @Get(':id/link')
  async link(@CurrentActor() actor: Actor, @Param('id', ParseUUIDPipe) id: string): Promise<{ url: string }> {
    const media = await this.db.getRepository(Media).findOneBy({ id });
    if (!media || (media.centerId !== null && media.centerId !== actor.user.centerId)) {
      throw new NotFoundException('Audio topilmadi');
    }
    return { url: this.signer.url(id) };
  }

  @Public()
  @Get(':id')
  async file(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('exp') exp: string,
    @Query('sig') sig: string,
    @Req() req: Request,
    @Res() res: Response,
  ): Promise<void> {
    if (!this.signer.verify(id, String(exp ?? ''), String(sig ?? ''))) {
      throw new ForbiddenException('Audio linkining muddati tugagan');
    }
    const media = await this.db.getRepository(Media).createQueryBuilder('m')
      .addSelect('m.data').where('m.id = :id', { id }).getOne();
    if (!media) throw new NotFoundException('Audio topilmadi');

    res.setHeader('Content-Type', media.mime);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    // Dev panel boshqa portda turadi; link imzosiz ochilmaydi
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

    // iOS va ba'zi pleyerlar faylni bo'laklab so'raydi
    const range = /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? ''));
    if (!range || (!range[1] && !range[2])) {
      res.setHeader('Content-Length', media.size);
      res.end(media.data);
      return;
    }
    const start = range[1] ? Number(range[1]) : Math.max(0, media.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), media.size - 1) : media.size - 1;
    if (start > end || start >= media.size) {
      res.status(416).setHeader('Content-Range', `bytes */${media.size}`);
      res.end();
      return;
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${media.size}`);
    res.setHeader('Content-Length', end - start + 1);
    res.end(media.data.subarray(start, end + 1));
  }
}
