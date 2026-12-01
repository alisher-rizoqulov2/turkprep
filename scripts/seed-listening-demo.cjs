// SINOV Dinleme testlari: matnni sintetik ovozga aylantirib (espeak-ng + lame) umumiy bazaga qo'shadi.
// Ovoz robotnikiga o'xshaydi: haqiqiy imtihon uchun odam o'qigan audio yuklang.
//
//   sudo apt-get install espeak-ng lame
//   (apps/api yig'ilgan va migratsiya qilingan bo'lsin)
//   node scripts/seed-listening-demo.cjs --check     matnlarni tekshirish
//   node scripts/seed-listening-demo.cjs             qoralama qilib qo'shish
//   node scripts/seed-listening-demo.cjs --publish   qo'shib e'lon qilish
const { createRequire } = require('module');
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const items = require('../content/dinleme/sinov.cjs');
for (const item of items) {
  if (!item.text.trim() || !item.questions.length) throw new Error(item.title + ': matn yoki savol yo\'q');
  for (const [prompt, options, answer] of item.questions) {
    if (!prompt || options.length < 2 || !(answer >= 0 && answer < options.length)) {
      throw new Error(item.title + ': savol noto\'g\'ri -> ' + prompt);
    }
  }
}
console.log(`${items.length} ta test, ${items.reduce((n, i) => n + i.questions.length, 0)} ta savol tekshirildi`);
if (process.argv.includes('--check')) process.exit(0);

const api = path.join(__dirname, '..', 'apps', 'api');
const req = createRequire(path.join(api, 'package.json'));
req('dotenv').config({ path: process.env.ENV_FILE || path.join(api, '.env') });
req('reflect-metadata');
const dist = (p) => req(path.join(api, 'dist', p));
const publish = process.argv.includes('--publish');

function speak(item, dir) {
  const wav = path.join(dir, item.file + '.wav');
  const mp3 = path.join(dir, item.file + '.mp3');
  // Sekinroq nutq (daqiqasiga 130 so'z): til o'rganuvchi uchun
  execFileSync('espeak-ng', ['-v', 'tr', '-s', '130', '-g', '6', '-w', wav, '--stdin'], { input: item.text });
  execFileSync('lame', ['--quiet', '-m', 'm', '-b', '48', wav, mp3]);
  return fs.readFileSync(mp3);
}

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dinleme-'));
  const source = dist('data-source').default;
  await source.initialize();
  try {
    const { Media } = dist('entities/media.entity');
    const { Test } = dist('entities/learning.entities');
    const { audioMime, MAX_AUDIO_BYTES } = dist('learning/media.controller');
    for (const item of items) {
      const title = `${item.level} · ${item.title} (sinov audio)`;
      if (await source.getRepository(Test).existsBy({ title })) {
        console.log('bor, o\'tkazildi: ' + title);
        continue;
      }
      const data = speak(item, dir);
      if (audioMime(data) !== 'audio/mpeg' || data.length > MAX_AUDIO_BYTES) throw new Error(title + ': audio yaroqsiz');
      await source.transaction(async (em) => {
        const media = await em.save(Media, em.create(Media, {
          centerId: null, createdBy: null, mime: 'audio/mpeg', size: data.length, data,
        }));
        await em.save(Test, em.create(Test, {
          title, level: item.level, durationMin: item.durationMin, isPublished: publish, centerId: null, createdBy: null,
          content: {
            passages: [{
              title: item.title,
              text: item.text,
              audioId: media.id,
              questions: item.questions.map(([prompt, options, answer]) => ({ prompt, options, answer })),
            }],
          },
        }));
      });
      console.log(`qo'shildi${publish ? ' va e\'lon qilindi' : ''}: ${title} (${Math.round(data.length / 1024)} KB)`);
    }
  } finally {
    await source.destroy();
    fs.rmSync(dir, { recursive: true, force: true });
  }
})().catch((e) => {
  console.error('XATO: ' + e.message);
  process.exit(1);
});
