import { Body, Controller, ForbiddenException, Get, Header, Headers, HttpCode, Post, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { Throttle } from '@nestjs/throttler';
import { IsString, Matches } from 'class-validator';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { DataSource } from 'typeorm';
import { centerIsOpen } from '../common/center-access';
import { CredentialsVault } from '../common/credentials-vault';
import { hashPassword, IsPassword } from '../common/password';
import { normalizePhone } from '../common/phone';
import { Center } from '../entities/center.entity';
import { Session } from '../entities/session.entity';
import { User } from '../entities/user.entity';
import { Public } from './decorators';

class RedeemBody {
  @IsString() @Matches(/^[a-fA-F0-9]{32}$/) code: string;
  @IsPassword() password: string;
}

type Update = {
  message?: {
    chat?: { id?: number; type?: string };
    from?: { id?: number; is_bot?: boolean };
    text?: string;
    contact?: { user_id?: number; phone_number?: string };
    forward_origin?: object;
  };
};

const sha = (input: string) => createHash('sha256').update(input).digest('hex');
const codeLifetime = 10 * 60_000;

@Controller('auth/telegram')
@Public()
export class TelegramRecoveryController {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly vault: CredentialsVault) {}

  private enabled() {
    return !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_WEBHOOK_SECRET
      && /^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(process.env.TELEGRAM_BOT_USERNAME ?? ''));
  }

  @Get('config')
  config() {
    return { username: this.enabled() ? process.env.TELEGRAM_BOT_USERNAME : null };
  }

  @Post('webhook') @HttpCode(200)
  async webhook(@Headers('x-telegram-bot-api-secret-token') secret: string | undefined, @Body() update: Update) {
    const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (!this.enabled() || !expected || !secret || !timingSafeEqual(Buffer.from(sha(expected)), Buffer.from(sha(secret)))) {
      throw new ForbiddenException();
    }

    const message = update?.message;
    const userId = message?.from?.id;
    if (!message || message.chat?.type !== 'private' || !Number.isSafeInteger(userId)
      || userId !== message.chat.id || message.from?.is_bot || message.forward_origin) return { ok: true };

    if (typeof message.text === 'string' && /^\/start(?:\s|$)/.test(message.text)) {
      await this.send(userId!, 'TurkPrep hisobini faollashtirish yoki parolni tiklash uchun o‘z raqamingizni ulashing.', {
        keyboard: [[{ text: 'O‘z raqamimni ulashish', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true,
      });
    } else if (message.contact) {
      if (message.contact.user_id !== userId || typeof message.contact.phone_number !== 'string') {
        await this.send(userId!, 'Davom etish uchun tugma orqali o‘zingizning raqamingizni yuboring.');
        return { ok: true };
      }
      const phone = normalizePhone(message.contact.phone_number);
      if (!/^\+[1-9]\d{7,14}$/.test(phone)) return { ok: true };
      await this.issue(userId!, phone);
    }
    return { ok: true };
  }

  private async issue(chatId: number, phone: string) {
    const accounts = await this.db.getRepository(User).findBy({ phone, isActive: true, role: 'student' });
    const lines: string[] = [];
    for (const account of accounts) {
      const center = account.centerId && await this.db.getRepository(Center).findOneBy({ id: account.centerId });
      if (!center || !centerIsOpen(center)) continue;
      const code = randomBytes(16).toString('hex');
      const now = Date.now();
      const updated = await this.db.getRepository(User).createQueryBuilder().update()
        .set({ recoveryHash: sha(code), recoveryExpiresAt: new Date(now + codeLifetime) })
        .where('id = :id AND phone = :phone AND is_active', { id: account.id, phone })
        .andWhere('(recovery_expires_at IS NULL OR recovery_expires_at <= :before)', { before: new Date(now + codeLifetime - 60_000) })
        .execute();
      if (updated.affected) lines.push(`Login: ${account.login}\nKod: ${code}`);
    }
    if (lines.length === 0) {
      await this.send(chatId, 'Yangi kod berilmadi. Avval yuborilgan kodni tekshiring yoki markaz admini bilan bog‘laning.');
      return;
    }
    // Telegram limits one text message to 4096 characters.
    for (let i = 0; i < lines.length; i += 20) {
      await this.send(chatId, lines.slice(i, i + 20).join('\n\n') + '\n\nKodni TurkPrep ilovasiga kiriting. Kod 10 daqiqa amal qiladi.', { remove_keyboard: true });
    }
  }

  private async send(chatId: number, text: string, replyMarkup?: object) {
    let sent = false;
    try {
      const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId, text, reply_markup: replyMarkup }),
        signal: AbortSignal.timeout(8000),
      });
      sent = response.ok;
    } catch {
      // Do not propagate request URLs containing the bot token.
    }
    if (!sent) throw new ServiceUnavailableException('Telegram vaqtincha javob bermadi');
  }

  @Post('redeem') @HttpCode(200)
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Header('Cache-Control', 'no-store')
  async redeem(@Body() body: RedeemBody) {
    if (!this.enabled()) throw new ServiceUnavailableException('Telegram orqali tiklash sozlanmagan');
    return this.db.transaction(async (em) => {
      const user = await em.getRepository(User).createQueryBuilder('u')
        .addSelect('u.recoveryExpiresAt')
        .where('u.recovery_hash = :hash AND u.role = :role AND u.is_active', { hash: sha(body.code.toLowerCase()), role: 'student' })
        .setLock('pessimistic_write').getOne();
      if (!user?.recoveryExpiresAt || user.recoveryExpiresAt.getTime() <= Date.now() || !user.centerId) {
        throw new UnauthorizedException('Kod yaroqsiz yoki muddati tugagan');
      }
      const center = await em.findOneBy(Center, { id: user.centerId });
      if (!center || !centerIsOpen(center)) throw new UnauthorizedException('Kod yaroqsiz yoki muddati tugagan');
      await em.update(User, user.id, {
        passwordHash: await hashPassword(body.password), passwordEnc: this.vault.encrypt(body.password, user.login),
        recoveryHash: null, recoveryExpiresAt: null, mustChangePassword: false, failedAttempts: 0, lockedUntil: null,
      });
      await em.delete(Session, { userId: user.id });
      return { login: user.login };
    });
  }
}
