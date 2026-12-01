import { createHmac, timingSafeEqual } from 'node:crypto';

/** Imtihon 240 daqiqagacha bo'lishi mumkin, link shu vaqtdan uzoqroq yashaydi */
const LIFETIME_MS = 5 * 3_600_000;

/**
 * Audio pleyer Authorization sarlavhasini yubora olmaydi, shuning uchun link imzolanadi.
 * Link faqat ruxsat tekshirilgan javob ichida beriladi.
 */
export class MediaSigner {
  private readonly key: Buffer;

  constructor(secret: string) {
    this.key = createHmac('sha256', secret).update('turkprep-media').digest();
  }

  private sign(id: string, exp: number): string {
    return createHmac('sha256', this.key).update(`${id}.${exp}`).digest('base64url');
  }

  readonly url = (id: string, now = Date.now()): string => {
    const exp = now + LIFETIME_MS;
    return `/media/${id}?exp=${exp}&sig=${this.sign(id, exp)}`;
  };

  verify(id: string, exp: string, sig: string, now = Date.now()): boolean {
    const until = Number(exp);
    if (!Number.isSafeInteger(until) || until < now) return false;
    const expected = Buffer.from(this.sign(id, until));
    const given = Buffer.from(sig);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }
}
