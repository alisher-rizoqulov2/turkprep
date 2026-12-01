// SINOV Dinleme testlari: matnni sintetik ovozga aylantirib (espeak-ng + lame) umumiy bazaga qo'shadi.
// Ovoz robotnikiga o'xshaydi: haqiqiy imtihon uchun odam o'qigan audio yuklang.
//
//   sudo apt-get install espeak-ng lame
//   (apps/api yig'ilgan va migratsiya qilingan bo'lsin)
//   node scripts/seed-listening-demo.cjs --check     matnlarni tekshirish
//   node scripts/seed-listening-demo.cjs             qoralama qilib qo'shish
//   node scripts/seed-listening-demo.cjs --publish   qo'shib e'lon qilish
//   node scripts/seed-listening-demo.cjs --replace   mavjud sinov testlarining audiosini qayta yaratish
const { createRequire } = require('module');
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

(async () => {
  const { SpeechService } = dist('learning/speech.service');
  const speech = new SpeechService();
  const source = dist('data-source').default;
  await source.initialize();
  try {
    const { Media } = dist('entities/media.entity');
    const { Test } = dist('entities/learning.entities');
    const { audioMime, MAX_AUDIO_BYTES } = dist('learning/media.controller');
    for (const item of items) {
      const title = `${item.level} · ${item.title} (sinov audio)`;
      const existing = await source.getRepository(Test).findOneBy({ title });
      const replace = process.argv.includes('--replace');
      if (existing && !replace) {
        console.log('bor, o\'tkazildi: ' + title);
        continue;
      }
      if (!existing && replace) continue;
      const data = await speech.synthesize(item.text);
      if (audioMime(data) !== 'audio/mpeg' || data.length > MAX_AUDIO_BYTES) throw new Error(title + ': audio yaroqsiz');
      if (existing) {
        // Faqat fayl almashadi: test, vazifa va natijalar o'z joyida qoladi
        const id = existing.content.passages[0].audioId;
        await source.getRepository(Media).update({ id }, { data, size: data.length });
        console.log(`audio yangilandi: ${title} (${Math.round(data.length / 6000)} soniya)`);
        continue;
      }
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
  }
})().catch((e) => {
  console.error('XATO: ' + e.message);
  process.exit(1);
});
