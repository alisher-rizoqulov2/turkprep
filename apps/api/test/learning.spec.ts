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

const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:5439/turkprep_test';
const PASS = randomBytes(12).toString('base64url');

let app: INestApplication;
let db: DataSource;
const http = () => request(app.getHttpServer());
async function tokenOf(login: string): Promise<string> {
  return (await http().post('/auth/login').send({ login, password: PASS }).expect(200)).body.accessToken;
}
const as = (token: string) => ({
  get: (url: string) => http().get(url).auth(token, { type: 'bearer' }),
  post: (url: string, body?: object) => http().post(url).auth(token, { type: 'bearer' }).send(body),
  put: (url: string, body: object) => http().put(url).auth(token, { type: 'bearer' }).send(body),
  patch: (url: string, body: object) => http().patch(url).auth(token, { type: 'bearer' }).send(body),
  del: (url: string) => http().delete(url).auth(token, { type: 'bearer' }),
});
const account = (username: string) => ({ username, password: PASS, fullName: `Sinov ${username}` });

const testBody = () => ({
  title: 'Okuma sinovi',
  level: 'A2',
  durationMin: 20,
  content: {
    passages: [{
      title: 'Metin',
      text: 'Ali sabah erken kalkar.',
      questions: [
        { prompt: 'Soru 1', options: ['a', 'b', 'c'], answer: 1, explanation: 'MAXFIY-IZOH' },
        { prompt: 'Soru 2', options: ['a', 'b'], answer: 0 },
      ],
    }],
  },
});

let root: string;
let alpha: string;
let beta: string;
let ali: string;
let outsider: string;
let ids: { ali: string; other: string; teacher: string; betaStudent: string; group: string; test: string; assignment: string };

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
  root = await tokenOf('root');
  for (const code of ['alpha', 'beta']) {
    await as(root).post('/centers', { name: code, code, admin: account('admin') }).expect(201);
  }
  alpha = await tokenOf('alpha.admin');
  beta = await tokenOf('beta.admin');
  const add = async (token: string, name: string, role: string) =>
    (await as(token).post('/users', { ...account(name), role }).expect(201)).body.id as string;
  ids = {
    ali: await add(alpha, 'ali', 'student'),
    other: await add(alpha, 'other', 'student'),
    teacher: await add(alpha, 'ustoz', 'teacher'),
    betaStudent: await add(beta, 'vali', 'student'),
    group: '', test: '', assignment: '',
  };
});

afterAll(async () => {
  await app?.close();
});

describe('testlar bazasi', () => {
  it('faqat super admin qo\'shadi va noto\'g\'ri tuzilma rad etiladi', async () => {
    await http().post('/admin/tests').send(testBody()).expect(401);
    const bad = testBody();
    bad.content.passages[0].questions[1].answer = 4;
    await as(root).post('/admin/tests', bad).expect(400);
    await as(root).post('/admin/tests', { ...testBody(), content: { passages: [] } }).expect(400);
    await as(root).post('/admin/tests', { ...testBody(), content: undefined }).expect(400);
    ids.test = (await as(root).post('/admin/tests', testBody()).expect(201)).body.id;
  });

  it("qoralama markazga ko'rinmaydi va vazifaga berilmaydi", async () => {
    expect((await as(alpha).get('/library').expect(200)).body).toEqual([]);
    ids.group = (await as(alpha).post('/groups', { name: 'A2', teacherId: ids.teacher }).expect(201)).body.id;
    await as(alpha).post('/assignments', { testId: ids.test, groupId: ids.group }).expect(404);
    await as(root).post(`/admin/tests/${ids.test}/publish`).expect(204);
    expect((await as(alpha).get('/library')).body).toHaveLength(1);
  });
});

describe('guruhlar', () => {
  it("boshqa markaz odamini qo'shib bo'lmaydi", async () => {
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.betaStudent] }).expect(404);
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.teacher] }).expect(404);
    await as(beta).post('/groups', { name: 'B', teacherId: ids.teacher }).expect(404);
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.ali] }).expect(204);
  });

  it("boshqa markaz guruhni ko'rmaydi va o'zgartira olmaydi", async () => {
    expect((await as(beta).get('/groups').expect(200)).body).toEqual([]);
    await as(beta).patch(`/groups/${ids.group}`, { name: 'x' }).expect(404);
    await as(beta).put(`/groups/${ids.group}/students`, { studentIds: [] }).expect(404);
    await as(beta).del(`/groups/${ids.group}`).expect(404);
    await as(beta).post('/assignments', { testId: ids.test, groupId: ids.group }).expect(404);
  });
});

describe('vazifa va topshirish', () => {
  it('vazifa beriladi, ikkinchi marta berilmaydi', async () => {
    const body = { testId: ids.test, groupId: ids.group };
    ids.assignment = (await as(alpha).post('/assignments', body).expect(201)).body.id;
    await as(alpha).post('/assignments', body).expect(409);
    await as(beta).get(`/assignments/${ids.assignment}/results`).expect(404);
    await as(beta).del(`/assignments/${ids.assignment}`).expect(404);
  });

  it("vazifa berilgan testni o'zgartirib yoki o'chirib bo'lmaydi", async () => {
    await as(root).post(`/admin/tests/${ids.test}/unpublish`).expect(409);
    await as(root).put(`/admin/tests/${ids.test}`, testBody()).expect(409);
    await as(root).del(`/admin/tests/${ids.test}`).expect(409);
    const copy = (await as(root).post(`/admin/tests/${ids.test}/copy`).expect(201)).body;
    expect(copy.isPublished).toBe(false);
  });

  it("guruhda bo'lmagan va boshqa markaz o'quvchisi vazifani ko'rmaydi", async () => {
    ali = await tokenOf('alpha.ali');
    expect((await as(ali).get('/my/assignments').expect(200)).body).toHaveLength(1);
    for (const login of ['alpha.other', 'beta.vali']) {
      outsider = await tokenOf(login);
      expect((await as(outsider).get('/my/assignments')).body).toEqual([]);
      await as(outsider).post(`/my/assignments/${ids.assignment}/start`).expect(404);
      await as(outsider).get(`/my/assignments/${ids.assignment}/result`).expect(404);
    }
  });

  it("test boshlanganda to'g'ri javob va izoh yuborilmaydi, vaqt qayta boshlanmaydi", async () => {
    const url = `/my/assignments/${ids.assignment}`;
    await as(ali).post(`${url}/submit`, { answers: [1, 0] }).expect(409);
    const exam = (await as(ali).post(`${url}/start`).expect(200)).body;
    expect(JSON.stringify(exam)).not.toMatch(/"answer"|explanation|MAXFIY/);
    expect(exam.secondsLeft).toBeLessThanOrEqual(1200);
    await db.query("UPDATE attempts SET started_at = now() - interval '5 minutes'");
    expect((await as(ali).post(`${url}/start`).expect(200)).body.secondsLeft).toBeLessThanOrEqual(900);
    await as(ali).get(`${url}/result`).expect(404);
  });

  it("ball serverda hisoblanadi, faqat bir marta topshiriladi", async () => {
    const url = `/my/assignments/${ids.assignment}`;
    await as(ali).post(`${url}/submit`, { answers: [1] }).expect(400);
    await as(ali).post(`${url}/submit`, { answers: [1, 'x'] }).expect(400);
    await as(ali).post(`${url}/submit`, { answers: [1, 0], score: 99 }).expect(400);
    const results = await Promise.all([1, 2].map(() => as(ali).post(`${url}/submit`, { answers: [1, null] })));
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    const review = (await as(ali).get(`${url}/result`).expect(200)).body;
    expect(review).toMatchObject({ score: 1, total: 2, isLate: false });
    await as(ali).post(`${url}/start`).expect(409);
  });

  it('markaz natijani va savollar statistikasini ko\'radi', async () => {
    const res = (await as(alpha).get(`/assignments/${ids.assignment}/results`).expect(200)).body;
    expect(res.rows).toMatchObject([{ login: 'alpha.ali', status: 'done', score: 1, total: 2 }]);
    expect(res.questions.map((q: { correctPercent: number }) => q.correctPercent)).toEqual([100, 0]);
    expect(res.assignment).toMatchObject({ studentCount: 1, submittedCount: 1, averagePercent: 50 });
    await as(alpha).del(`/assignments/${ids.assignment}`).expect(409);
    await as(alpha).del(`/groups/${ids.group}`).expect(409);
    expect((await as(alpha).get('/dashboard/center').expect(200)).body).toMatchObject({ submissions: 1, averagePercent: 50 });
    expect((await as(beta).get('/dashboard/center')).body).toMatchObject({ submissions: 0, assignments: 0, recent: [] });
    await as(alpha).get('/dashboard/admin').expect(403);
    await as(root).get('/dashboard/admin').expect(200);
  });

  it("muddati o'tgan vazifani boshlab bo'lmaydi, kech topshirish belgilanadi", async () => {
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.ali, ids.other] }).expect(204);
    outsider = await tokenOf('alpha.other');
    const url = `/my/assignments/${ids.assignment}`;
    await db.query("UPDATE assignments SET due_at = now() - interval '1 hour'");
    await as(outsider).post(`${url}/start`).expect(403);
    await db.query('UPDATE assignments SET due_at = NULL');
    await as(outsider).post(`${url}/start`).expect(200);
    await db.query("UPDATE attempts SET started_at = now() - interval '2 hours' WHERE submitted_at IS NULL");
    expect((await as(outsider).post(`${url}/submit`, { answers: [1, 0] }).expect(200)).body).toMatchObject({ score: 2, isLate: true });
  });
});

describe('erkin mashq va reyting', () => {
  let practiceTest: string;
  let bek: string;

  beforeAll(async () => {
    practiceTest = (await as(root).post('/admin/tests', { ...testBody(), title: 'Mashq testi' }).expect(201)).body.id;
    await as(root).post(`/admin/tests/${practiceTest}/publish`).expect(204);
    ali = await tokenOf('alpha.ali');
    await as(alpha).post('/users', { ...account('bek'), role: 'student' }).expect(201);
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.ali, ids.other] }).expect(204);
    bek = await tokenOf('alpha.bek');
  });

  it("topshirilmagan vazifadagi test mashqda yopiq", async () => {
    const bekId = (await as(alpha).get('/users?role=student')).body.find((u: { login: string }) => u.login === 'alpha.bek').id;
    await as(alpha).put(`/groups/${ids.group}/students`, { studentIds: [ids.ali, ids.other, bekId] }).expect(204);
    const list = (await as(bek).get('/my/practice').expect(200)).body;
    expect(list.find((i: { testId: string }) => i.testId === ids.test).status).toBe('locked');
    await as(bek).post(`/my/practice/${ids.test}/start`).expect(403);
    await as(bek).get(`/my/practice/${ids.test}/result`).expect(403);
    // vazifani topshirgan o'quvchiga ochiq
    await as(ali).post(`/my/practice/${ids.test}/start`).expect(200);
  });

  it("javob yubormay beriladi, qayta ishlash mumkin, XP faqat birinchisidan", async () => {
    const url = `/my/practice/${practiceTest}`;
    await as(bek).post(`${url}/submit`, { answers: [1, 0] }).expect(409);
    const exam = (await as(bek).post(`${url}/start`).expect(200)).body;
    expect(JSON.stringify(exam)).not.toMatch(/"answer"|explanation|MAXFIY/);
    await as(bek).post(`${url}/submit`, { answers: [1, null] }).expect(200);
    const first = (await as(bek).get('/my/overview').expect(200)).body;
    expect(first).toMatchObject({ completed: 1, xp: 10, streakDays: 1, weekCompleted: 1, averagePercent: 50 });
    await as(bek).post(`${url}/start`).expect(200);
    await as(bek).post(`${url}/submit`, { answers: [1, 0] }).expect(200);
    expect((await as(bek).get('/my/overview')).body).toMatchObject({ completed: 2, xp: 10 });
    const item = (await as(bek).get('/my/practice')).body.find((i: { testId: string }) => i.testId === practiceTest);
    expect(item).toMatchObject({ status: 'done', attempts: 2, bestPercent: 100 });
    expect((await as(bek).get(`${url}/result`).expect(200)).body.score).toBe(2);
  });

  it("reytingda faqat o'z markazi, familiya qisqartiriladi", async () => {
    const mine = (await as(bek).get('/my/leaderboard?period=all').expect(200)).body;
    expect(mine.me).toMatchObject({ isMe: true, name: 'Sinov b.'.replace('b.', 'B.'), xp: 10 });
    expect(mine.rows.every((r: object) => !('login' in r) && !('studentId' in r))).toBe(true);
    const vali = await tokenOf('beta.vali');
    const other = (await as(vali).get('/my/leaderboard?period=all')).body;
    expect(other.rows).toHaveLength(1);
    expect(other.rows[0]).toMatchObject({ isMe: true, xp: 0 });
    await as(vali).get('/my/leaderboard?period=year').expect(400);
    await as(alpha).get('/my/overview').expect(403);
  });

  it("mashq qilingan testni o'zgartirib bo'lmaydi", async () => {
    await as(root).post(`/admin/tests/${practiceTest}/unpublish`).expect(409);
    await as(root).del(`/admin/tests/${practiceTest}`).expect(409);
  });
});

describe('ommaviy qo\'shish', () => {
  const rows = (...names: string[]) => ({ users: names.map((n) => ({ ...account(n), role: 'student' })) });

  it("bitta qator xato bo'lsa hech kim qo'shilmaydi", async () => {
    const res = await as(alpha).post('/users/import', rows('yangi1', 'ali')).expect(409);
    expect(res.body.message).toContain('2-qator');
    expect(await db.getRepository(User).existsBy({ login: 'alpha.yangi1' })).toBe(false);
  });

  it("limit ommaviy qo'shishda ham ishlaydi", async () => {
    const center = (await as(root).get('/centers')).body.find((c: { code: string }) => c.code === 'beta');
    await as(root).patch(`/centers/${center.id}`, { studentLimit: 2 }).expect(200);
    await as(beta).post('/users/import', rows('imp1', 'imp2')).expect(409);
    await as(beta).post('/users/import', rows('imp1')).expect(201);
    await as(root).post('/users/import', rows('imp9')).expect(403);
  });
});
