import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule, configureApp } from '../src/app.module';
import { hashPassword } from '../src/common/password';
import { User } from '../src/entities/user.entity';
import { dayKey } from '../src/learning/stats';

const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:5439/turkprep_test';
const PASS = randomBytes(12).toString('base64url');
const HOUR = 3_600_000;
const ESSAY = 'Benim ailem küçük. Annem öğretmen, babam doktor.';

let app: INestApplication;
let db: DataSource;
const http = () => request(app.getHttpServer());
const t: Record<string, string> = {};
const id: Record<string, string> = {};
const auth = (token: string) => ({
  get: (url: string) => http().get(url).auth(token, { type: 'bearer' }),
  post: (url: string, body?: object) => http().post(url).auth(token, { type: 'bearer' }).send(body),
  put: (url: string, body: object) => http().put(url).auth(token, { type: 'bearer' }).send(body),
});
const account = (username: string) => ({ username, password: PASS, fullName: 'Sinov ' + username });
const login = async (name: string, client: string) =>
  (await http().post('/auth/login').send({ login: name, password: PASS, client }).expect(200)).body.accessToken as string;
const writing = (extra: object = {}) => ({
  title: 'Ailem', level: 'A1', durationMin: 30,
  content: { passages: [], writing: { prompt: 'Ailenizi anlatın.', minWords: 20 }, ...extra },
});
const reading = {
  title: 'Okuma', level: 'A1', durationMin: 10,
  content: { passages: [{ title: 'M', text: 'Metin.', questions: [{ prompt: 'S', options: ['a', 'b'], answer: 0 }] }] },
};
const publish = async (token: string, body: object) => {
  const test = (await auth(token).post('/admin/tests', body).expect(201)).body.id as string;
  await auth(token).post('/admin/tests/' + test + '/publish').expect(204);
  return test;
};
const give = async (testId: string, extra: object = {}) =>
  (await auth(t.teacher).post('/assignments', { testId, groupId: id.group, ...extra }).expect(201)).body.id as string;
const essayUrl = (assignment: string) => '/assignments/' + assignment + '/essays/' + id.student;

beforeAll(async () => {
  if (!new URL(databaseUrl).pathname.endsWith('_test')) throw new Error('Test bazasi nomi _test bilan tugashi shart');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register({
      databaseUrl, jwtSecret: randomBytes(48).toString('hex'), credentialsKey: randomBytes(32).toString('hex'),
    })],
  })
    .overrideProvider(ThrottlerStorage)
    .useValue({ increment: async () => ({ totalHits: 1, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
    .compile();
  app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  db = app.get(DataSource);
  await db.dropDatabase();
  await db.runMigrations();
  await db.getRepository(User).save({
    login: 'root', passwordHash: await hashPassword(PASS), fullName: 'Root', role: 'super_admin', centerId: null,
  });
  t.root = await login('root', 'panel');
  for (const code of ['alpha', 'beta']) {
    await auth(t.root).post('/centers', { name: code, code, admin: account('admin') }).expect(201);
    t[code] = await login(code + '.admin', 'panel');
  }
  const add = async (name: string, role: string) =>
    (await auth(t.alpha).post('/users', { ...account(name), role }).expect(201)).body.id as string;
  id.teacher = await add('ustoz', 'teacher');
  await add('boshqa', 'teacher');
  id.student = await add('ali', 'student');
  id.group = (await auth(t.alpha).post('/groups', { name: 'G', teacherId: id.teacher }).expect(201)).body.id;
  await auth(t.alpha).put('/groups/' + id.group + '/students', { studentIds: [id.student] }).expect(204);
  t.teacher = await login('alpha.ustoz', 'panel');
  t.other = await login('alpha.boshqa', 'panel');
  t.student = await login('alpha.ali', 'mobile');
}, 60_000);
afterAll(async () => { await app?.close(); });

describe('Yozma topshiriq yaratish', () => {
  it('noto\'g\'ri tuzilma rad etiladi', async () => {
    await auth(t.teacher).post('/admin/tests', writing({ passages: reading.content.passages })).expect(400);
    await auth(t.teacher).post('/admin/tests', { ...reading, content: { passages: [] } }).expect(400);
    await auth(t.teacher).post('/admin/tests', writing({ writing: { prompt: '  ', minWords: 20 } })).expect(400);
    await auth(t.teacher).post('/admin/tests', writing({ writing: { prompt: 'x', minWords: 0 } })).expect(400);
  });

  it('turi yazma bo\'ladi va umumiy bazada bo\'lsa ham erkin mashqqa chiqmaydi', async () => {
    const created = (await auth(t.teacher).post('/admin/tests', writing()).expect(201)).body;
    expect(created).toMatchObject({ skill: 'yazma', questionCount: 0 });
    await auth(t.teacher).post('/admin/tests/' + created.id + '/publish').expect(204);
    id.test = created.id;
    const global = await publish(t.root, writing());
    const practice = (await auth(t.student).get('/my/practice').expect(200)).body;
    expect(practice.some((p: { testId: string }) => p.testId === global)).toBe(false);
    await auth(t.student).post('/my/practice/' + global + '/start').expect(404);
  });
});

describe('Yozish va topshirish', () => {
  it('qoralama serverda saqlanadi', async () => {
    id.hw = await give(id.test);
    await auth(t.student).put('/my/assignments/' + id.hw + '/draft', { text: 'erta' }).expect(409);
    const first = (await auth(t.student).post('/my/assignments/' + id.hw + '/start').expect(200)).body;
    expect(first.writing).toEqual({ prompt: 'Ailenizi anlatın.', minWords: 20, draft: '' });
    await auth(t.student).put('/my/assignments/' + id.hw + '/draft', { text: 'Benim ailem' }).expect(204);
    await auth(t.student).put('/my/assignments/' + id.hw + '/draft', { text: 'x'.repeat(10_001) }).expect(400);
    const again = (await auth(t.student).post('/my/assignments/' + id.hw + '/start').expect(200)).body;
    expect(again.writing.draft).toBe('Benim ailem');
  });

  it('javoblar yo\'li yopiq; bir marta topshiriladi; baho hali yo\'q', async () => {
    await auth(t.student).post('/my/assignments/' + id.hw + '/submit', { answers: [] }).expect(400);
    const sent = (await auth(t.student).post('/my/assignments/' + id.hw + '/essay', { text: ESSAY }).expect(200)).body;
    expect(sent.writing).toMatchObject({ text: ESSAY, graded: false, feedback: null });
    await auth(t.student).post('/my/assignments/' + id.hw + '/essay', { text: 'boshqa' }).expect(409);
    await auth(t.student).put('/my/assignments/' + id.hw + '/draft', { text: 'boshqa' }).expect(409);
  });

  it('baho kutayotgan ish hech bir hisobotni buzmaydi va o\'rtachaga kirmaydi', async () => {
    const [item] = (await auth(t.teacher).get('/assignments').expect(200)).body;
    expect(item).toMatchObject({ skill: 'yazma', submittedCount: 1, pendingReview: 1, averagePercent: null });
    const results = (await auth(t.teacher).get('/assignments/' + id.hw + '/results').expect(200)).body;
    expect(results.rows[0]).toMatchObject({ status: 'done', needsReview: true, score: null });
    const dash = (await auth(t.teacher).get('/dashboard/center').expect(200)).body;
    expect(dash).toMatchObject({ pendingReview: 1, submissions: 1, averagePercent: null, recent: [] });
    await auth(t.teacher).get('/groups/' + id.group + '/overview').expect(200);
    await auth(t.teacher).get('/students/' + id.student + '/profile').expect(200);
    const month = dayKey(new Date()).slice(0, 7);
    const report = (await auth(t.teacher).get('/reports/monthly?month=' + month).expect(200)).body;
    expect(report.rows[0]).toMatchObject({ completion: 100, homeworkAverage: null, done: 1 });
    const overview = (await auth(t.student).get('/my/overview').expect(200)).body;
    expect(overview).toMatchObject({ history: [], xp: 0, averagePercent: null });
    await auth(t.student).get('/my/leaderboard?period=all').expect(200);
    await auth(t.root).get('/dashboard/admin').expect(200);
    const centers = (await auth(t.root).get('/centers').expect(200)).body;
    await auth(t.root).get('/dashboard/centers/' + centers.find((c: { code: string }) => c.code === 'alpha').id).expect(200);
  });
});

describe('Baholash', () => {
  it('faqat o\'z guruhi o\'qituvchisi yoki markaz admini ko\'radi va baholaydi', async () => {
    for (const token of [t.other, t.beta]) {
      await auth(token).get(essayUrl(id.hw)).expect(404);
      await auth(token).put(essayUrl(id.hw), { grade: 100, feedback: '' }).expect(404);
    }
    await auth(t.student).get(essayUrl(id.hw)).expect(403);
    await auth(t.student).put(essayUrl(id.hw), { grade: 100, feedback: '' }).expect(403);
    await auth(t.root).get(essayUrl(id.hw)).expect(403);
    const essay = (await auth(t.teacher).get(essayUrl(id.hw)).expect(200)).body;
    expect(essay).toMatchObject({ text: ESSAY, grade: null, minWords: 20 });
    await auth(t.alpha).get(essayUrl(id.hw)).expect(200);
  });

  it('noto\'g\'ri ball rad etiladi, to\'g\'risi hamma joyga yetib boradi', async () => {
    for (const grade of [-1, 101, 7.5, '80']) {
      await auth(t.teacher).put(essayUrl(id.hw), { grade, feedback: '' }).expect(400);
    }
    await auth(t.teacher).put(essayUrl(id.hw), { grade: 85, feedback: '  Yaxshi yozilgan.  ' }).expect(204);
    const mine = (await auth(t.student).get('/my/assignments/' + id.hw + '/result').expect(200)).body;
    expect(mine).toMatchObject({ score: 85, total: 100, writing: { graded: true, feedback: 'Yaxshi yozilgan.' } });
    const overview = (await auth(t.student).get('/my/overview').expect(200)).body;
    // 85 ball: 9 "to'g'ri javob" = 90 XP, insho reytingni bosib ketmaydi
    expect(overview).toMatchObject({ xp: 90, averagePercent: 85 });
    expect(overview.history[0].skill).toBe('yazma');
    const month = dayKey(new Date()).slice(0, 7);
    const report = (await auth(t.teacher).get('/reports/monthly?month=' + month).expect(200)).body;
    expect(report.rows[0].homeworkAverage).toBe(85);
    expect((await auth(t.teacher).get('/dashboard/center').expect(200)).body.pendingReview).toBe(0);
  });

  it('o\'rtachada har bir ish teng: 1 savolli test 100 ballik insho bilan bir xil vaznda', async () => {
    const hw = await give(await publish(t.teacher, reading));
    await auth(t.student).post('/my/assignments/' + hw + '/start').expect(200);
    await auth(t.student).post('/my/assignments/' + hw + '/essay', { text: 'x' }).expect(400);
    await auth(t.student).post('/my/assignments/' + hw + '/submit', { answers: [1] }).expect(200);
    await auth(t.teacher).get('/assignments/' + hw + '/essays/' + id.student).expect(404);
    expect((await auth(t.teacher).get('/dashboard/center').expect(200)).body.averagePercent).toBe(43);
    expect((await auth(t.student).get('/my/overview').expect(200)).body.averagePercent).toBe(43);
    const centers = (await auth(t.root).get('/centers').expect(200)).body;
    const alpha = centers.find((c: { code: string }) => c.code === 'alpha').id;
    const view = (await auth(t.root).get('/dashboard/centers/' + alpha).expect(200)).body;
    expect(view.studentRows[0].averagePercent).toBe(43);
  });

  it('ochiq imtihonda baho va izoh yopilgunicha ko\'rinmaydi', async () => {
    const test = await publish(t.teacher, writing());
    const dueAt = new Date(Date.now() + HOUR).toISOString();
    const exam = await give(test, { kind: 'exam', dueAt });
    await auth(t.student).post('/my/assignments/' + exam + '/start').expect(200);
    await auth(t.student).post('/my/assignments/' + exam + '/essay', { text: ESSAY }).expect(200);
    await auth(t.teacher).put(essayUrl(exam), { grade: 70, feedback: 'MAXFIY-IZOH' }).expect(204);
    const hidden = (await auth(t.student).get('/my/assignments/' + exam + '/result').expect(200)).body;
    expect(hidden).toMatchObject({ hiddenUntil: dueAt, score: 0, writing: { graded: false, feedback: null } });
    expect(JSON.stringify(hidden)).not.toContain('MAXFIY-IZOH');
  });
});

describe('Konuşma topshirish va baholash', () => {
  it('faqat biriktirilgan xodim javobni eshitadi va baholaydi', async () => {
    const prompt = 'Yaşadığınız şehri anlatın.';
    const testId = await publish(t.teacher, { ...reading, content: { passages: [], speaking: { prompt } } });
    const assignment = await give(testId);
    const student = '/my/assignments/' + assignment;
    const review = '/assignments/' + assignment + '/speaking/' + id.student;
    const started = (await auth(t.student).post(student + '/start').expect(200)).body;
    expect(started.speaking).toEqual({ prompt });
    await auth(t.student).post(student + '/submit', { answers: [] }).expect(400);

    // Synthetic MP4 header used to exercise the upload and access checks.
    const audio = Buffer.alloc(128);
    audio.write('ftyp', 4);
    const send = (bytes: Buffer) => http().post(student + '/speaking')
      .auth(t.student, { type: 'bearer' })
      .attach('audio', bytes, { filename: 'sample.m4a', contentType: 'audio/mp4' });
    await send(Buffer.alloc(128)).expect(400);
    const submitted = (await send(audio).expect(200)).body;
    expect(submitted.speaking).toEqual({ graded: false, feedback: null });
    await send(audio).expect(200);
    await auth(t.student).get(review).expect(403);
    for (const token of [t.other, t.beta]) {
      await auth(token).get(review).expect(404);
      await auth(token).put(review, { grade: 100, feedback: '' }).expect(404);
    }

    const response = (await auth(t.teacher).get(review).expect(200)).body;
    expect(response).toMatchObject({ prompt, audio: audio.toString('base64'), grade: null });
    await auth(t.teacher).put(review, { grade: 84, feedback: 'Fikr aniq.' }).expect(204);
    const result = (await auth(t.student).get(student + '/result').expect(200)).body;
    expect(result).toMatchObject({ score: 84, total: 100, speaking: { graded: true, feedback: 'Fikr aniq.' } });
  });
});
describe('Markaz xabarlari', () => {
  it('kirishdagi suhbatni boshqa markazga ochmaydi va o‘qilmagan javobni ko‘rsatadi', async () => {
    const guest = (await http().post('/support/guest').send({
      centerCode: 'alpha', login: 'alpha.ali', text: 'Kirishda yordam kerak',
    }).expect(201)).body;
    const inbox = (await auth(t.alpha).get('/support/threads').expect(200)).body;
    const thread = inbox.find((item: { login: string }) => item.login === 'alpha.ali');
    expect(thread.adminUnread).toBe(true);
    await auth(t.beta).post('/support/threads/' + thread.id + '/read').expect(404);
    await auth(t.teacher).post('/support/threads/' + thread.id + '/read').expect(403);
    await auth(t.alpha).post('/support/threads/' + thread.id + '/read').expect(200);
    await auth(t.alpha).post('/support/threads/' + thread.id + '/message', { text: 'Markazga murojaat qiling' }).expect(204);
    const status = () => http().post('/support/guest/status').send(guest).expect(200);
    expect((await status()).body.unread).toBe(true);
    const chat = (await http().post('/support/guest/read').send(guest).expect(200)).body;
    expect(chat.messages).toHaveLength(2);
    expect((await status()).body.unread).toBe(false);
    await http().post('/support/guest/read').send({ token: '0'.repeat(64) }).expect(404);
  });

  it('markaz e‘loni va yaqin vazifa eslatmasi o‘quvchiga chiqadi', async () => {
    await auth(t.alpha).post('/notices/center', { title: 'Mashg‘ulot', text: 'Vazifalarni ishlang' }).expect(201);
    await auth(t.beta).post('/notices/center', { title: 'Boshqa markaz', text: 'Maxfiy' }).expect(201);
    const upcoming = await give(await publish(t.teacher, reading), { dueAt: new Date(Date.now() + 2 * HOUR).toISOString() });
    const notices = () => auth(t.student).get('/notices/mine').expect(200);
    const items = (await notices()).body;
    expect(items).toEqual(expect.arrayContaining([
      expect.objectContaining({ key: 'due:' + upcoming, read: false }),
      expect.objectContaining({ title: 'Mashg‘ulot', read: false }),
    ]));
    expect(items).not.toEqual(expect.arrayContaining([expect.objectContaining({ title: 'Boshqa markaz' })]));
    await auth(t.student).post('/notices/mine/read', { key: 'due:' + upcoming }).expect(204);
    expect((await notices()).body).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'due:' + upcoming, read: true })]));
  });
});
describe('Telegram hisobni tiklash', () => {
  const path = '/auth/telegram';
  const env = ['TELEGRAM_BOT_TOKEN', 'TELEGRAM_WEBHOOK_SECRET', 'TELEGRAM_BOT_USERNAME'] as const;
  const previous = env.map((key) => process.env[key]);
  beforeAll(() => {
    process.env.TELEGRAM_BOT_TOKEN = 'test-only';
    process.env.TELEGRAM_WEBHOOK_SECRET = 'test-only-webhook-secret';
    process.env.TELEGRAM_BOT_USERNAME = 'TurkPrepTestBot';
  });
  afterAll(() => {
    env.forEach((key, i) => { if (previous[i] === undefined) delete process.env[key]; else process.env[key] = previous[i]; });
  });

  it('tasdiqlangan Telegram kontakti eski login uchun bir martalik kod oladi', async () => {
    const phone = '+998901234567';
    await http().patch('/users/' + id.student).auth(t.alpha, { type: 'bearer' }).send({ phone: '+998 (90) 123-45-67' }).expect(200);
    const telegram = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 200 }));
    try {
      const update = (contactId: number) => ({
        message: { from: { id: 11 }, chat: { type: 'private', id: 11 }, contact: { user_id: contactId, phone_number: phone } },
      });
      const webhook = () => http().post(path + '/webhook').set('x-telegram-bot-api-secret-token', process.env.TELEGRAM_WEBHOOK_SECRET!);
      await http().post(path + '/webhook').send(update(11)).expect(403);
      await webhook().send(update(12)).expect(200);
      expect(String(telegram.mock.calls[0][1]?.body)).not.toContain('Kod:');
      await webhook().send(update(11)).expect(200);
      const sent = JSON.parse(String(telegram.mock.calls[1][1]?.body)).text as string;
      expect(sent).toContain('Login: alpha.ali');
      const code = /Kod: ([a-f0-9]{32})/.exec(sent)?.[1];
      expect(code).toBeDefined();
      const password = randomBytes(16).toString('base64url');
      await http().post(path + '/redeem').send({ code, password }).expect(200, { login: 'alpha.ali' });
      await http().post(path + '/redeem').send({ code, password }).expect(401);
      await auth(t.student).get('/auth/me').expect(401);
      await http().post('/auth/login').send({ login: 'alpha.ali', password, client: 'mobile' }).expect(200);
    } finally {
      telegram.mockRestore();
    }
  });
});