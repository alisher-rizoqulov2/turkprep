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
// Sinov parollari har ishga tushirishda yangidan yaratiladi
const secret = () => randomBytes(12).toString('base64url');
const PASS = secret();

let app: INestApplication;
let db: DataSource;

const http = () => request(app.getHttpServer());
const login = (user: string, password = PASS) => http().post('/auth/login').send({ login: user, password });
async function tokenOf(user: string, password = PASS): Promise<string> {
  const res = await login(user, password).expect(200);
  return res.body.accessToken;
}
const as = (token: string) => ({
  get: (url: string) => http().get(url).auth(token, { type: 'bearer' }),
  post: (url: string, body?: object) => http().post(url).auth(token, { type: 'bearer' }).send(body),
  patch: (url: string, body: object) => http().patch(url).auth(token, { type: 'bearer' }).send(body),
});
const account = (username: string) => ({ username, password: PASS, fullName: `Sinov ${username}` });

let superToken: string;
let alphaAdmin: string;
let betaAdmin: string;
let alphaId: string;
let betaStudentId: string;

beforeAll(async () => {
  // Faqat test bazasini tozalaymiz
  if (!new URL(databaseUrl).pathname.endsWith('_test')) throw new Error('Test bazasi nomi _test bilan tugashi shart');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register({ databaseUrl, jwtSecret: randomBytes(48).toString('hex'), credentialsKey: randomBytes(32).toString('hex') })],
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

  superToken = await tokenOf('root');
  const alpha = await as(superToken).post('/centers', { name: 'Alpha', code: 'alpha', studentLimit: 2, admin: account('admin') }).expect(201);
  alphaId = alpha.body.id;
  await as(superToken).post('/centers', { name: 'Beta', code: 'beta', admin: account('admin') }).expect(201);
  alphaAdmin = await tokenOf('alpha.admin');
  betaAdmin = await tokenOf('beta.admin');
  const s = await as(betaAdmin).post('/users', { ...account('vali'), role: 'student' }).expect(201);
  betaStudentId = s.body.id;
});

afterAll(async () => {
  await app?.close();
});

describe('migratsiya', () => {
  it('entity va migratsiya bir-biriga mos', async () => {
    const diff = await db.driver.createSchemaBuilder().log();
    expect(diff.upQueries.map((q) => q.query)).toEqual([]);
  });
});

describe('markazlar bir-birini ko\'rmaydi', () => {
  it("ro'yxatda faqat o'z foydalanuvchilari", async () => {
    const res = await as(alphaAdmin).get('/users').expect(200);
    expect(res.body.every((u: { login: string }) => u.login.startsWith('alpha.'))).toBe(true);
  });

  it('boshqa markaz foydalanuvchisini o\'zgartira olmaydi (404)', async () => {
    await as(alphaAdmin).patch(`/users/${betaStudentId}`, { isActive: false }).expect(404);
    await as(alphaAdmin).post(`/users/${betaStudentId}/password`, { password: secret() }).expect(404);
    await tokenOf('beta.vali'); // paroli va holati o'zgarmagan
  });

  it("so'rovda centerId yuborib bo'lmaydi", async () => {
    await as(alphaAdmin).post('/users', { ...account('hack'), role: 'student', centerId: betaStudentId }).expect(400);
    await as(alphaAdmin).get(`/users?centerId=${alphaId}`).expect(400);
  });

  it("bir xil username har markazda alohida login bo'ladi", async () => {
    const res = await as(alphaAdmin).post('/users', { ...account('vali'), role: 'student' }).expect(201);
    expect(res.body.login).toBe('alpha.vali');
    expect(res.body.passwordHash).toBeUndefined();
    await as(alphaAdmin).post('/users', { ...account('vali'), role: 'teacher' }).expect(409);
  });
});

describe('rollar', () => {
  it('tokensiz va soxta token bilan kirib bo\'lmaydi', async () => {
    await http().get('/users').expect(401);
    await as('soxta.token.qiymat').get('/users').expect(401);
  });

  it("markaz admini markazlarni boshqara olmaydi", async () => {
    await as(alphaAdmin).get('/centers').expect(403);
    await as(alphaAdmin).patch(`/centers/${alphaId}`, { studentLimit: null }).expect(403);
  });

  it('admin yoki super admin rolini bera olmaydi', async () => {
    for (const role of ['center_admin', 'super_admin']) {
      await as(alphaAdmin).post('/users', { ...account('boss'), role }).expect(400);
    }
  });

  it("o'quvchi va o'qituvchi foydalanuvchilarni boshqara olmaydi", async () => {
    await as(alphaAdmin).post('/users', { ...account('ustoz'), role: 'teacher' }).expect(201);
    for (const user of ['alpha.ustoz', 'beta.vali']) {
      await as(await tokenOf(user)).get('/users').expect(403);
    }
  });

  it("super admin markaz ichidagi /users ni ishlatmaydi", async () => {
    await as(superToken).get('/users').expect(403);
  });
});

describe("parolni ko'rish", () => {
  it("markaz o'z o'quvchisining parolini ko'radi, bazada ochiq matn yo'q", async () => {
    const res = await as(betaAdmin).get(`/users/${betaStudentId}/password`).expect(200);
    expect(res.body).toEqual({ password: PASS });
    expect(res.headers['cache-control']).toBe('no-store');
    const [row] = await db.query('SELECT password_enc, password_hash FROM users WHERE id = $1', [betaStudentId]);
    expect(row.password_enc).toBeTruthy();
    expect(JSON.stringify(row)).not.toContain(PASS);
    const list = await as(betaAdmin).get('/users').expect(200);
    expect(JSON.stringify(list.body)).not.toMatch(/password|Enc|Hash/);
  });

  it("boshqa markaz, o'quvchi va super admin /users orqali ko'ra olmaydi", async () => {
    await as(alphaAdmin).get(`/users/${betaStudentId}/password`).expect(404);
    await as(await tokenOf('beta.vali')).get(`/users/${betaStudentId}/password`).expect(403);
    await as(superToken).get(`/users/${betaStudentId}/password`).expect(403);
    await http().get(`/users/${betaStudentId}/password`).expect(401);
  });

  it("super admin faqat markaz adminlarining parolini ko'radi", async () => {
    const admins = (await as(superToken).get(`/centers/${alphaId}/admins`).expect(200)).body;
    expect(admins.map((a: { login: string }) => a.login)).toEqual(['alpha.admin']);
    const url = `/centers/${alphaId}/admins/${admins[0].id}/password`;
    expect((await as(superToken).get(url).expect(200)).body).toEqual({ password: PASS });
    // o'quvchi yoki boshqa markaz id si bilan ishlamaydi
    await as(superToken).get(`/centers/${alphaId}/admins/${betaStudentId}/password`).expect(404);
    await as(alphaAdmin).get(url).expect(403);
    await as(betaAdmin).get(`/centers/${alphaId}/admins`).expect(403);
  });

  it("parol almashganda ko'rinadigan nusxa ham yangilanadi", async () => {
    const created = (await as(betaAdmin).post('/users', { ...account('yangi'), role: 'teacher' }).expect(201)).body;
    const url = `/users/${created.id}/password`;
    const next = secret();
    await as(betaAdmin).post(url, { password: next }).expect(204);
    expect((await as(betaAdmin).get(url)).body.password).toBe(next);
    const own = secret();
    await as(await tokenOf('beta.yangi', next)).post('/auth/change-password', { currentPassword: next, newPassword: own }).expect(204);
    expect((await as(betaAdmin).get(url)).body.password).toBe(own);
  });

  it("shifr boshqa akkauntga ko'chirilsa ochilmaydi", async () => {
    const teacher = await db.getRepository(User).findOneByOrFail({ login: 'beta.yangi' });
    await db.query('UPDATE users SET password_enc = (SELECT password_enc FROM users WHERE id = $1) WHERE id = $2', [betaStudentId, teacher.id]);
    expect((await as(betaAdmin).get(`/users/${teacher.id}/password`)).body).toEqual({ password: null });
  });
});

describe("o'quvchi limiti", () => {
  it("limitdan oshmaydi, parallel so'rovda ham", async () => {
    // alpha: limit 2, hozir 1 ta (alpha.vali)
    const results = await Promise.all(
      ['par1', 'par2', 'par3'].map((u) => as(alphaAdmin).post('/users', { ...account(u), role: 'student' })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
  });

  it('noto\'g\'ri sozlamalar rad etiladi', async () => {
    await as(superToken).patch(`/centers/${alphaId}`, { name: null }).expect(400);
    await as(superToken).patch(`/centers/${alphaId}`, { maxStudentDevices: 0 }).expect(400);
    await as(superToken).patch(`/centers/${alphaId}`, { expiresAt: '2026-13-40' }).expect(400);
    await as(superToken).post('/centers', { name: 'Adminsiz', code: 'noadmin' }).expect(400);
  });
});

describe('sessiya va bloklash', () => {
  it("o'quvchi ikkinchi qurilmadan kirsa, birinchisi chiqib ketadi", async () => {
    const first = (await login('beta.vali').expect(200)).body;
    const second = await tokenOf('beta.vali');
    await as(first.accessToken).get('/auth/me').expect(401);
    await http().post('/auth/refresh').send({ refreshToken: first.refreshToken }).expect(401);
    await as(second).get('/auth/me').expect(200);
  });

  it("web panelga o'quvchi kirolmaydi va telefoni uzilmaydi, o'qituvchi kiradi", async () => {
    const phone = await tokenOf('beta.vali');
    const panel = (user: string) => http().post('/auth/login').send({ login: user, password: PASS, client: 'panel' });
    await panel('beta.vali').expect(403);
    await panel('alpha.ustoz').expect(200);
    await as(phone).get('/auth/me').expect(200);
    await panel('beta.admin').expect(200);
    await panel('root').expect(200);
  });

  it('refresh token bir marta ishlaydi', async () => {
    const { refreshToken } = (await login('beta.vali').expect(200)).body;
    await http().post('/auth/refresh').send({ refreshToken }).expect(200);
    await http().post('/auth/refresh').send({ refreshToken }).expect(401);
  });

  it('bloklangan o\'quvchi darhol chiqib ketadi', async () => {
    const token = await tokenOf('beta.vali');
    await as(betaAdmin).patch(`/users/${betaStudentId}`, { isActive: false }).expect(200);
    await as(token).get('/auth/me').expect(401);
    await login('beta.vali').expect(403);
    await as(betaAdmin).patch(`/users/${betaStudentId}`, { isActive: true }).expect(200);
  });

  it('bloklangan yoki muddati tugagan markaz darhol yopiladi', async () => {
    const token = await tokenOf('alpha.admin');
    await as(superToken).patch(`/centers/${alphaId}`, { isActive: false }).expect(200);
    await as(token).get('/users').expect(403);
    await login('alpha.admin').expect(403);
    await as(superToken).patch(`/centers/${alphaId}`, { isActive: true, expiresAt: '2020-01-01' }).expect(200);
    await login('alpha.admin').expect(403);
    await as(superToken).patch(`/centers/${alphaId}`, { expiresAt: null }).expect(200);
    await login('alpha.admin').expect(200);
  });

  it('majburiy parol almashtirish', async () => {
    await as(superToken).post('/centers', { name: 'Gamma', code: 'gamma', forcePasswordChange: true, admin: account('admin') }).expect(201);
    const token = await tokenOf('gamma.admin');
    await as(token).get('/users').expect(403);
    const next = secret();
    await as(token).post('/auth/change-password', { currentPassword: PASS, newPassword: next }).expect(204);
    await as(token).get('/users').expect(200);
    await login('gamma.admin').expect(401);
    await login('gamma.admin', next).expect(200);
  });

  it("5 ta xato paroldan keyin akkaunt vaqtincha qulflanadi", async () => {
    for (let i = 0; i < 5; i++) await login('beta.admin', 'xato-parol').expect(401);
    await login('beta.admin').expect(403);
  });
});
