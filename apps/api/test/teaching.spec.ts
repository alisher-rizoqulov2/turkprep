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

let app: INestApplication;
let db: DataSource;
const http = () => request(app.getHttpServer());
async function tokenOf(login: string, client?: 'panel' | 'mobile'): Promise<string> {
  return (await http().post('/auth/login').send({ login, password: PASS, client }).expect(200)).body.accessToken;
}
const as = (token: string) => ({
  get: (url: string) => http().get(url).auth(token, { type: 'bearer' }),
  post: (url: string, body?: object) => http().post(url).auth(token, { type: 'bearer' }).send(body),
  put: (url: string, body: object) => http().put(url).auth(token, { type: 'bearer' }).send(body),
  patch: (url: string, body: object) => http().patch(url).auth(token, { type: 'bearer' }).send(body),
  del: (url: string) => http().delete(url).auth(token, { type: 'bearer' }),
});
const account = (username: string) => ({ username, password: PASS, fullName: `Sinov ${username}` });
const testBody = (title: string) => ({
  title,
  level: 'B1',
  durationMin: 20,
  content: {
    passages: [{
      title: 'Metin',
      text: 'Kısa bir metin.',
      questions: [
        { prompt: 'Birinci', options: ['MAXFIY-A', 'b'], answer: 0, explanation: 'MAXFIY-IZOH' },
        { prompt: 'İkinci', options: ['a', 'b'], answer: 1 },
      ],
    }],
  },
});

const t: Record<string, string> = {};
const id: Record<string, string> = {};
const month = dayKey(new Date()).slice(0, 7);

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
  t.root = await tokenOf('root');
  for (const code of ['alpha', 'beta']) {
    await as(t.root).post('/centers', { name: code, code, admin: account('admin') }).expect(201);
  }
  t.alpha = await tokenOf('alpha.admin');
  t.beta = await tokenOf('beta.admin');
  const add = async (token: string, name: string, role: string) =>
    (await as(token).post('/users', { ...account(name), role }).expect(201)).body.id as string;
  id.t1 = await add(t.alpha, 'ustoz1', 'teacher');
  id.t2 = await add(t.alpha, 'ustoz2', 'teacher');
  for (const name of ['ali', 'bek', 'vali']) id[name] = await add(t.alpha, name, 'student');
  id.betaTeacher = await add(t.beta, 'ustoz', 'teacher');
  const group = async (name: string, teacherId: string, studentIds: string[]) => {
    const gid = (await as(t.alpha).post('/groups', { name, teacherId }).expect(201)).body.id as string;
    await as(t.alpha).put(`/groups/${gid}/students`, { studentIds }).expect(204);
    return gid;
  };
  id.g1 = await group('G1', id.t1, [id.ali, id.bek]);
  id.g2 = await group('G2', id.t2, [id.vali]);
  t.t1 = await tokenOf('alpha.ustoz1', 'panel');
  t.t2 = await tokenOf('alpha.ustoz2', 'panel');
  t.betaTeacher = await tokenOf('beta.ustoz', 'panel');
  id.global = (await as(t.root).post('/admin/tests', testBody('Umumiy')).expect(201)).body.id;
  await as(t.root).post(`/admin/tests/${id.global}/publish`).expect(204);
});

afterAll(async () => {
  await app?.close();
});

describe("o'qituvchi chegarasi", () => {
  it("faqat o'z guruhini ko'radi", async () => {
    const groups = (await as(t.t1).get('/groups').expect(200)).body;
    expect(groups.map((g: { name: string }) => g.name)).toEqual(['G1']);
    await as(t.t1).get(`/groups/${id.g1}/overview`).expect(200);
    await as(t.t1).get(`/groups/${id.g2}/overview`).expect(404);
    await as(t.betaTeacher).get(`/groups/${id.g1}/overview`).expect(404);
    await as(t.t1).get(`/students/${id.ali}/profile`).expect(200);
    await as(t.t1).get(`/students/${id.vali}/profile`).expect(404);
    await as(t.betaTeacher).get(`/students/${id.ali}/profile`).expect(404);
    await as(t.beta).get(`/students/${id.ali}/profile`).expect(404);
    await as(t.t1).get(`/reports/monthly?month=${month}&groupId=${id.g2}`).expect(404);
  });

  it("parollar, foydalanuvchilar, guruh tarkibi va markazga yetolmaydi", async () => {
    await as(t.t1).get('/users').expect(403);
    await as(t.t1).get(`/users/${id.ali}/password`).expect(403);
    await as(t.t1).post(`/users/${id.ali}/password`, { password: PASS }).expect(403);
    await as(t.t1).patch(`/users/${id.ali}`, { isActive: false }).expect(403);
    await as(t.t1).post('/groups', { name: 'Yangi' }).expect(403);
    await as(t.t1).put(`/groups/${id.g1}/students`, { studentIds: [] }).expect(403);
    await as(t.t1).patch(`/groups/${id.g2}`, { teacherId: id.t1 }).expect(403);
    await as(t.t1).del(`/groups/${id.g1}`).expect(403);
    await as(t.t1).get('/centers').expect(403);
    await as(t.t1).get('/dashboard/admin').expect(403);
    const profile = (await as(t.t1).get(`/students/${id.ali}/profile`)).body;
    expect(JSON.stringify(profile)).not.toMatch(/password/i);
  });

  it("boshqa guruhga vazifa bera olmaydi", async () => {
    await as(t.t1).post('/assignments', { testId: id.global, groupId: id.g2 }).expect(404);
    id.hw2 = (await as(t.t2).post('/assignments', { testId: id.global, groupId: id.g2 }).expect(201)).body.id;
    await as(t.t1).get(`/assignments/${id.hw2}/results`).expect(404);
    await as(t.t1).del(`/assignments/${id.hw2}`).expect(404);
    expect((await as(t.t1).get('/assignments')).body).toEqual([]);
    expect((await as(t.t1).get('/dashboard/center').expect(200)).body).toMatchObject({ groups: 1, students: 2, assignments: 0 });
  });
});

describe('markaz testlari', () => {
  it("o'qituvchi test yaratadi; boshqa markaz va super admin ko'rmaydi", async () => {
    const created = (await as(t.t1).post('/admin/tests', testBody('Dekabr imtihoni')).expect(201)).body;
    id.exam = created.id;
    expect(created).toMatchObject({ scope: 'center', canEdit: true });
    for (const outsider of [t.beta, t.betaTeacher, t.root]) {
      await as(outsider).get(`/admin/tests/${id.exam}`).expect(404);
      await as(outsider).post(`/admin/tests/${id.exam}/publish`).expect(404);
      await as(outsider).post(`/admin/tests/${id.exam}/copy`).expect(404);
      await as(outsider).del(`/admin/tests/${id.exam}`).expect(404);
    }
  });

  it("boshqa o'qituvchi o'zgartira olmaydi, markaz admini oladi", async () => {
    expect((await as(t.t2).get(`/admin/tests/${id.exam}`).expect(200)).body.canEdit).toBe(false);
    await as(t.t2).put(`/admin/tests/${id.exam}`, testBody('Buzildi')).expect(403);
    await as(t.t2).del(`/admin/tests/${id.exam}`).expect(403);
    await as(t.alpha).put(`/admin/tests/${id.exam}`, testBody('Dekabr imtihoni')).expect(200);
    await as(t.t1).post(`/admin/tests/${id.exam}/publish`).expect(204);
  });

  it("umumiy testni o'zgartira olmaydi, lekin nusxa oladi", async () => {
    await as(t.alpha).put(`/admin/tests/${id.global}`, testBody('x')).expect(404);
    await as(t.alpha).del(`/admin/tests/${id.global}`).expect(404);
    const copy = (await as(t.t1).post(`/admin/tests/${id.global}/copy`).expect(201)).body;
    expect(copy).toMatchObject({ scope: 'center', isPublished: false });
    const names = async (token: string) => (await as(token).get('/library').expect(200)).body.map((x: { title: string }) => x.title).sort();
    expect(await names(t.alpha)).toEqual(['Dekabr imtihoni', 'Umumiy']);
    expect(await names(t.beta)).toEqual(['Umumiy']);
    await as(t.beta).get(`/library/${id.exam}`).expect(404);
    await as(t.beta).post('/groups', { name: 'B1' }).expect(201);
    const betaGroup = (await as(t.beta).get('/groups')).body[0].id;
    await as(t.beta).post('/assignments', { testId: id.exam, groupId: betaGroup }).expect(404);
  });

  it("markaz testi erkin mashqda chiqmaydi", async () => {
    const ali = await tokenOf('alpha.ali', 'mobile');
    const list = (await as(ali).get('/my/practice').expect(200)).body;
    expect(list.map((x: { title: string }) => x.title)).toEqual(['Umumiy']);
    await as(ali).post(`/my/practice/${id.exam}/start`).expect(404);
  });
});

describe('imtihon', () => {
  it("tugash vaqtisiz yoki noto'g'ri vaqt bilan berilmaydi", async () => {
    const base = { testId: id.exam, groupId: id.g1, kind: 'exam' };
    await as(t.t1).post('/assignments', base).expect(400);
    await as(t.t1).post('/assignments', { ...base, dueAt: new Date(Date.now() - HOUR).toISOString() }).expect(400);
    await as(t.t1).post('/assignments', {
      ...base, opensAt: new Date(Date.now() + 2 * HOUR).toISOString(), dueAt: new Date(Date.now() + HOUR).toISOString(),
    }).expect(400);
    id.examAssignment = (await as(t.t1).post('/assignments', {
      ...base, opensAt: new Date(Date.now() + HOUR).toISOString(), dueAt: new Date(Date.now() + 3 * HOUR).toISOString(),
    }).expect(201)).body.id;
  });

  it('boshlanish vaqtigacha savollar berilmaydi', async () => {
    const ali = await tokenOf('alpha.ali', 'mobile');
    const [item] = (await as(ali).get('/my/assignments').expect(200)).body;
    expect(item).toMatchObject({ kind: 'exam', isUpcoming: true });
    const res = await as(ali).post(`/my/assignments/${id.examAssignment}/start`).expect(403);
    expect(JSON.stringify(res.body)).not.toContain('MAXFIY');
  });

  it("yopilguncha to'g'ri javoblar ko'rinmaydi, yopilgach ochiladi", async () => {
    await db.query("UPDATE assignments SET opens_at = now() - interval '1 minute' WHERE id = $1", [id.examAssignment]);
    const ali = await tokenOf('alpha.ali', 'mobile');
    const url = `/my/assignments/${id.examAssignment}`;
    await as(ali).post(`${url}/start`).expect(200);
    const submitted = (await as(ali).post(`${url}/submit`, { answers: [0, 0] }).expect(200)).body;
    expect(submitted).toMatchObject({ score: 1, total: 2, questions: [] });
    expect(submitted.hiddenUntil).toBeTruthy();
    const again = (await as(ali).get(`${url}/result`).expect(200)).body;
    expect(JSON.stringify([submitted, again])).not.toContain('MAXFIY');
    await db.query("UPDATE assignments SET opens_at = now() - interval '3 hours', due_at = now() - interval '1 minute' WHERE id = $1", [id.examAssignment]);
    const opened = (await as(ali).get(`${url}/result`).expect(200)).body;
    expect(opened.questions).toHaveLength(2);
    expect(opened.hiddenUntil).toBeUndefined();
  });

  it("ochiq imtihon javoblari o'quvchi hisobotida ham chiqmaydi", async () => {
    await db.query("UPDATE assignments SET due_at = now() + interval '1 hour' WHERE id = $1", [id.examAssignment]);
    const open = (await as(t.t1).get(`/students/${id.ali}/profile`).expect(200)).body;
    expect(open.mistakes).toEqual([]);
    await db.query("UPDATE assignments SET due_at = now() - interval '1 minute' WHERE id = $1", [id.examAssignment]);
    expect((await as(t.t1).get(`/students/${id.ali}/profile`)).body.mistakes.length).toBeGreaterThan(0);
  });

  it("umumiy test imtihonga berilsa, topshirgandan keyin ham mashqda yopiq", async () => {
    const aid = (await as(t.t1).post('/assignments', {
      testId: id.global, groupId: id.g1, kind: 'exam', dueAt: new Date(Date.now() + HOUR).toISOString(),
    }).expect(201)).body.id;
    const bek = await tokenOf('alpha.bek', 'mobile');
    await as(bek).post(`/my/assignments/${aid}/start`).expect(200);
    await as(bek).post(`/my/assignments/${aid}/submit`, { answers: [0, 1] }).expect(200);
    await as(bek).post(`/my/practice/${id.global}/start`).expect(403);
    await as(bek).get(`/my/practice/${id.global}/result`).expect(403);
  });
});

describe('guruh, o\'quvchi va oylik reyting', () => {
  it("yopilgan imtihonni topshirmagan 0 ball oladi, ochiq vazifa hisoblanmaydi", async () => {
    const report = (await as(t.t1).get(`/reports/monthly?month=${month}`).expect(200)).body;
    const row = (name: string) => report.rows.find((r: { fullName: string }) => r.fullName === `Sinov ${name}`);
    expect(report.rows).toHaveLength(2);
    // ali: imtihon 50% topshirgan -> 50*0.5 + 100 (bajarilganlik)*0.2, uy vazifasi yo'q => (25+20)/0.7
    expect(row('ali')).toMatchObject({ examAverage: 50, homeworkAverage: null, completion: 100, rating: 64 });
    await as(t.t1).get('/reports/monthly?month=2026-13').expect(400);
    await as(t.t1).get('/reports/monthly').expect(400);
  });

  it("keyin qo'shilgan o'quvchiga oldin yopilgan imtihon 'bajarmagan' bo'lmaydi", async () => {
    await db.query("UPDATE group_students SET joined_at = now() - interval '10 days' WHERE group_id = $1", [id.g1]);
    await as(t.alpha).put(`/groups/${id.g1}/students`, { studentIds: [id.ali, id.bek, id.vali] }).expect(204);
    const overview = (await as(t.t1).get(`/groups/${id.g1}/overview`).expect(200)).body;
    const student = (sid: string) => overview.students.find((s: { id: string }) => s.id === sid);
    expect(student(id.vali).cells[id.examAssignment]).toBeUndefined();
    expect(student(id.bek).cells[id.examAssignment].status).toBe('missed');
    expect(student(id.ali).cells[id.examAssignment]).toEqual({ status: 'done', percent: 50 });
    // tarkib qayta saqlanganda eski a'zolarning qo'shilgan sanasi o'zgarmaydi
    const [{ old }] = await db.query("SELECT bool_and(joined_at < now() - interval '9 days') AS old FROM group_students WHERE group_id = $1 AND student_id = ANY($2)", [id.g1, [id.ali, id.bek]]);
    expect(old).toBe(true);
  });

  it("o'quvchi sahifasida xatolar ko'rinadi va o'qituvchi boshqa guruh ishini ko'rmaydi", async () => {
    const mine = (await as(t.t1).get(`/students/${id.ali}/profile`).expect(200)).body;
    expect(mine.mistakes).toContainEqual(expect.objectContaining({ prompt: 'İkinci', chosen: 'a', correct: 'b' }));
    const vali = (await as(t.t1).get(`/students/${id.vali}/profile`).expect(200)).body;
    expect(vali.groups).toEqual(['G1']);
    expect(vali.items.every((i: { title: string; kind: string }) => i.kind !== 'homework')).toBe(true);
    expect((await as(t.alpha).get(`/students/${id.vali}/profile`)).body.groups).toEqual(['G1', 'G2']);
  });

  it("bajarmaganlar bosh sahifada ko'rinadi", async () => {
    const dashboard = (await as(t.t1).get('/dashboard/center').expect(200)).body;
    const bek = dashboard.attention.find((a: { studentId: string }) => a.studentId === id.bek);
    expect(bek.reasons.join()).toContain('bajarmagan');
  });
});

describe('Dashboard: markaz tarkibi', () => {
  const centerId = async (code: string): Promise<string> =>
    (await as(t.root).get('/dashboard/admin').expect(200)).body.centerRows.find((c: { code: string }) => c.code === code).id;

  it('super admin markaz kesimida va jami sonlarni ko\'radi', async () => {
    const { body } = await as(t.root).get('/dashboard/admin').expect(200);
    expect(body.centerRows.map((c: { code: string }) => c.code).sort()).toEqual(['alpha', 'beta']);
    for (const key of ['students', 'studying', 'teachers', 'submissions']) {
      expect(body[key]).toBe(body.centerRows.reduce((s: number, c: Record<string, number>) => s + c[key], 0));
    }
  });

  it('tanlangan markazning faqat o\'z odamlari chiqadi, parolsiz', async () => {
    const res = await as(t.root).get(`/dashboard/centers/${await centerId('alpha')}`).expect(200);
    expect(res.body.studentRows.length).toBeGreaterThan(0);
    for (const row of [...res.body.studentRows, ...res.body.teacherRows]) {
      expect(row.login.startsWith('alpha.')).toBe(true);
    }
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    expect(JSON.stringify(res.body)).not.toContain(PASS);
    expect(res.body.studying).toBe(res.body.studentRows.filter((s: { isStudying: boolean }) => s.isStudying).length);
    const beta = await as(t.root).get(`/dashboard/centers/${await centerId('beta')}`).expect(200);
    expect(beta.body.studentRows.every((s: { login: string }) => s.login.startsWith('beta.'))).toBe(true);
  });

  it('markaz xodimlari super admin ko\'rinishiga kira olmaydi', async () => {
    const id_ = await centerId('beta');
    for (const token of [t.alpha, t.beta, t.t1]) {
      await as(token).get(`/dashboard/centers/${id_}`).expect(403);
    }
    await as(t.root).get('/dashboard/centers/00000000-0000-4000-8000-000000000000').expect(404);
  });

  it('markaz admini hamma guruhni, o\'qituvchi faqat o\'zinikini ko\'radi', async () => {
    const admin = (await as(t.alpha).get('/dashboard/center').expect(200)).body;
    const names = admin.groupRows.map((g: { name: string }) => g.name);
    expect(names).toEqual(expect.arrayContaining(['G1', 'G2']));
    const teacher = (await as(t.t1).get('/dashboard/center').expect(200)).body;
    const own = teacher.groupRows.map((g: { name: string }) => g.name);
    expect(own).toContain('G1');
    expect(own).not.toContain('G2');
    expect(teacher.withoutGroup).toBe(0);
    expect(teacher.studying).toBeLessThanOrEqual(teacher.students);
    expect(admin.studying).toBeLessThanOrEqual(admin.students);
  });
});
