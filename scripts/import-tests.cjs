// content/okuma/*.cjs dagi testlarni tekshirib, server API orqali bazaga yuklaydi.
//   node scripts/import-tests.cjs --check            faqat tekshirish
//   node scripts/import-tests.cjs                    qoralama sifatida yuklash
//   node scripts/import-tests.cjs --publish          yuklab, e'lon qilish
// Nomi bazada bor test o'tkazib yuboriladi (qayta ishga tushirish xavfsiz).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'content', 'okuma');
const checkOnly = process.argv.includes('--check');
const publish = process.argv.includes('--publish');

/**
 * To'g'ri javob o'rni: har testda barcha o'rinlar navbat bilan ishlatiladi, tartib test nomidan
 * olinadi. Shunda javob doim "A" bo'lib qolmaydi va har yuklashda natija bir xil chiqadi.
 */
function positions(title, count, optionCount) {
  const hash = crypto.createHash('sha256').update(title).digest();
  // Savollar soni variantlarga teng bo'linmaydi: ortiqcha o'rin har testda boshqa harfga tushsin
  const list = Array.from({ length: count }, (_, i) => (i + hash[31]) % optionCount);
  for (let i = list.length - 1; i > 0; i--) {
    const j = hash[i % hash.length] % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function build(file) {
  const { level, durationMin, tests } = require(path.join(dir, file));
  return tests.map((t) => {
    const title = `${level} · ${t.title}`;
    const where = positions(title, t.q.length, t.q[0][1].length);
    const questions = t.q.map(([prompt, options, explanation], i) => {
      const [correct, ...wrong] = options;
      const answer = where[i] % options.length;
      const mixed = [...wrong];
      mixed.splice(answer, 0, correct);
      return { prompt, options: mixed, answer, explanation };
    });
    return { title, level, durationMin, content: { passages: [{ title: t.title, text: t.text, questions }] } };
  });
}

function problems(all) {
  const found = [];
  const titles = new Set();
  const prompts = new Map();
  for (const test of all) {
    if (titles.has(test.title)) found.push(`Takror nom: ${test.title}`);
    titles.add(test.title);
    const [passage] = test.content.passages;
    if (passage.text.trim().length < 150) found.push(`${test.title}: matn juda qisqa`);
    if (passage.questions.length !== 5) found.push(`${test.title}: savollar soni 5 emas`);
    for (const [i, q] of passage.questions.entries()) {
      const where = `${test.title}, ${i + 1}-savol`;
      if (!q.prompt?.trim() || !q.explanation?.trim()) found.push(`${where}: savol yoki izoh bo'sh`);
      if (q.options.length < 3 || q.options.some((o) => !o?.trim())) found.push(`${where}: variantlar yetarli emas`);
      if (new Set(q.options.map((o) => o.trim().toLowerCase())).size !== q.options.length) found.push(`${where}: takror variant`);
      const key = `${passage.title}|${q.prompt}`;
      if (prompts.has(key)) found.push(`${where}: takror savol`);
      prompts.set(key, true);
    }
  }
  return found;
}

async function main() {
  const all = fs.readdirSync(dir).filter((f) => f.endsWith('.cjs')).sort().flatMap(build);
  const found = problems(all);
  if (found.length) throw new Error('Kontentda xato:\n' + found.join('\n'));
  const questions = all.flatMap((t) => t.content.passages[0].questions);
  const spread = [0, 1, 2, 3].map((n) => questions.filter((q) => q.answer === n).length);
  console.log(`Tekshirildi: ${all.length} test, ${questions.length} savol. To'g'ri javob o'rni A/B/C/D: ${spread.join('/')}`);
  if (checkOnly) return;

  const envFile = process.env.ENV_FILE ?? path.join(root, 'apps', 'api', '.env');
  const fromFile = fs.existsSync(envFile)
    ? Object.fromEntries(
        fs.readFileSync(envFile, 'utf8').split(/\r?\n/)
          .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
      )
    : {};
  const env = { ...fromFile, ...process.env };
  if (!env.SUPER_ADMIN_LOGIN || !env.SUPER_ADMIN_PASSWORD) throw new Error('SUPER_ADMIN_LOGIN va SUPER_ADMIN_PASSWORD kerak');
  const base = process.env.IMPORT_API_URL ?? `http://localhost:${env.PORT ?? 3100}`;
  let token;
  async function call(method, url, body) {
    const r = await fetch(base + url, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body && JSON.stringify(body),
    });
    const data = r.status === 204 ? null : await r.json();
    if (!r.ok) throw new Error(`${url} ${r.status} ${JSON.stringify(data.message)}`);
    return data;
  }
  token = (await call('POST', '/auth/login', {
    login: env.SUPER_ADMIN_LOGIN, password: env.SUPER_ADMIN_PASSWORD, client: 'panel',
  })).accessToken;
  const existing = new Set((await call('GET', '/admin/tests')).map((t) => t.title));
  let added = 0;
  for (const test of all) {
    if (existing.has(test.title)) continue;
    const created = await call('POST', '/admin/tests', test);
    if (publish) await call('POST', `/admin/tests/${created.id}/publish`);
    added++;
  }
  await call('POST', '/auth/logout');
  console.log(`Yuklandi: ${added}, oldin bor edi: ${all.length - added}${publish ? " (yangilari e'lon qilindi)" : ' (qoralama)'}`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
