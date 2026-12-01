import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

/**
 * Markaz parolni keyin ko'rib aytib bera olishi uchun nusxa AES-256-GCM bilan shifrlanadi.
 * Kirishni tekshirishda faqat hash ishlatiladi. Kalit bazada saqlanmaydi: faqat baza o'g'irlansa,
 * nusxalarni ochib bo'lmaydi. Kalit yo'qolsa, nusxalar tiklanmaydi.
 * `login` shifrga bog'lanadi: bir akkaunt qiymatini boshqasiga ko'chirib bo'lmaydi.
 */
export class CredentialsVault {
  private readonly key: Buffer;

  constructor(hexKey: string) {
    if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) throw new Error("CREDENTIALS_KEY 64 ta hex belgi bo'lishi kerak");
    this.key = Buffer.from(hexKey, 'hex');
  }

  encrypt(plain: string, login: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv).setAAD(Buffer.from(login));
    const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64');
  }

  /** Ochib bo'lmasa (boshqa kalit, buzilgan qiymat) null */
  decrypt(stored: string, login: string): string | null {
    try {
      const raw = Buffer.from(stored, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', this.key, raw.subarray(0, 12), { authTagLength: 16 })
        .setAAD(Buffer.from(login))
        .setAuthTag(raw.subarray(12, 28));
      return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    } catch {
      return null;
    }
  }
}
