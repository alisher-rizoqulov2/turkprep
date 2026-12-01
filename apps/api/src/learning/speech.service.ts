import { HttpException, HttpStatus, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Taxminan 3 daqiqalik nutq; natija audio chegarasidan ancha kichik chiqadi */
export const MAX_SPEECH_CHARS = 3000;
/** Server kichik: bir vaqtda ko'p ovoz yaratilmaydi */
const MAX_PARALLEL = 2;

/** Matn buyruq qatoriga emas, stdin ga beriladi: shell ham, argument ham yo'q */
function run(command: string, args: string[], input?: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = execFile(command, args, { timeout: 60_000 }, (error) => (error ? reject(error) : resolve()));
    // Dastur topilmasa yoki erta to'xtasa, yozishdagi xato jarayonni yiqitmasin
    child.stdin?.on('error', () => {});
    child.stdin?.end(input ?? '');
  });
}

/**
 * Turkcha matnni MP3 ga aylantiradi (serverda: apt install espeak-ng lame).
 * Ovoz sintetik. Tabiiyroq xizmatga o'tilsa, faqat shu klass almashadi.
 */
export class SpeechService {
  private active = 0;

  constructor(private readonly speaker = 'espeak-ng', private readonly encoder = 'lame') {}

  async synthesize(text: string): Promise<Buffer> {
    if (this.active >= MAX_PARALLEL) {
      throw new HttpException("Hozir boshqa audio yaratilmoqda. Birozdan keyin urining", HttpStatus.TOO_MANY_REQUESTS);
    }
    this.active++;
    let dir: string | null = null;
    try {
      dir = await mkdtemp(join(tmpdir(), 'turkprep-tts-'));
      const wav = join(dir, 'speech.wav');
      const mp3 = join(dir, 'speech.mp3');
      // So'zlar orasiga qo'shimcha pauza qo'yilmaydi: u nutqni uzuq-yuluq qiladi
      await run(this.speaker, ['-v', 'tr', '-s', '145', '-w', wav, '--stdin'], text);
      await run(this.encoder, ['--quiet', '-m', 'm', '-b', '48', wav, mp3]);
      return await readFile(mp3);
    } catch {
      throw new ServiceUnavailableException("Serverda ovoz yaratib bo'lmadi. Tayyor audio yuklang");
    } finally {
      this.active--;
      if (dir) await rm(dir, { recursive: true, force: true });
    }
  }
}
