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
import { audioMime } from '../src/learning/media.controller';
import { MediaSigner } from '../src/learning/media-signer';
import { SpeechService } from '../src/learning/speech.service';

const databaseUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres@127.0.0.1:5439/turkprep_test';
const PASS = randomBytes(12).toString('base64url');
const SECRET = randomBytes(48).toString('hex');
/** ID3 sarlavhali sun'iy "mp3" */
const AUDIO = Buffer.concat([Buffer.from('ID3'), Buffer.from(Array.from({ length: 500 }, (_, i) => i % 251))]);
const TRANSCRIPT = 'MAXFIY-TRANSKRIPT';

let app: INestApplication;
/** Testda haqiqiy ovoz dasturi shart emas: yuborilgan matnlar yozib boriladi */
const spoken: string[] = [];
const http = () => request(app.getHttpServer());
const t: Record<string, string> = {};
const id: Record<string, string> = {};
const auth = (token: string) => ({
  get: (url: string) => http().get(url).auth(token, { type: 'bearer' }),
  post: (url: string, body?: object) => http().post(url).auth(token, { type: 'bearer' }).send(body),
  put: (url: string, body: object) => http().put(url).auth(token, { type: 'bearer' }).send(body),
  audio: (data: Buffer) => http().post('/media').auth(token, { type: 'bearer' }).set('Content-Type', 'audio/mpeg').send(data),
});
const account = (username: string) => ({ username, password: PASS, fullName: 'Sinov ' + username });
const login = async (name: string, client: string) =>
  (await http().post('/auth/login').send({ login: name, password: PASS, client }).expect(200)).body.accessToken as string;
const body = (passages: object[]) => ({ title: 'Dinleme sinovi', level: 'A1', durationMin: 10, content: { passages } });
const passage = (extra: object) => ({
  title: 'Parca', text: TRANSCRIPT, questions: [{ prompt: 'Soru', options: ['a', 'b'], answer: 0 }], ...extra,
});
const binary = (res: request.Response, done: (e: Error | null, b: Buffer) => void) => {
  const parts: Buffer[] = [];
  (res as unknown as NodeJS.ReadableStream).on('data', (c: Buffer) => parts.push(c));
  (res as unknown as NodeJS.ReadableStream).on('end', () => done(null, Buffer.concat(parts)));
};

beforeAll(async () => {
  if (!new URL(databaseUrl).pathname.endsWith('_test')) throw new Error('Test bazasi nomi _test bilan tugashi shart');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule.register({ databaseUrl, jwtSecret: SECRET, credentialsKey: randomBytes(32).toString('hex') })],
  })
    .overrideProvider(SpeechService)
    .useValue({ synthesize: async (text: string) => { spoken.push(text); return AUDIO; } })
    .overrideProvider(ThrottlerStorage)
    .useValue({ increment: async () => ({ totalHits: 1, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
    .compile();
  app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  const db = app.get(DataSource);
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
  id.student = await add('ali', 'student');
  id.group = (await auth(t.alpha).post('/groups', { name: 'G', teacherId: id.teacher }).expect(201)).body.id;
  await auth(t.alpha).put('/groups/' + id.group + '/students', { studentIds: [id.student] }).expect(204);
  t.teacher = await login('alpha.ustoz', 'panel');
  t.student = await login('alpha.ali', 'mobile');
}, 60_000);
afterAll(async () => { await app?.close(); });

describe('Audio fayl', () => {
  it('turi ichidagi baytlarga qarab aniqlanadi', () => {
    expect(audioMime(AUDIO)).toBe('audio/mpeg');
    expect(audioMime(Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypM4A '), Buffer.alloc(200)]))).toBe('audio/mp4');
    expect(audioMime(Buffer.from('<html>' + 'x'.repeat(300)))).toBeNull();
    expect(audioMime(Buffer.from('ID3'))).toBeNull();
  });

  it('faqat xodim yuklaydi; audio bo\'lmagan va katta fayl rad etiladi', async () => {
    await auth(t.student).audio(AUDIO).expect(403);
    await http().post('/media').set('Content-Type', 'audio/mpeg').send(AUDIO).expect(401);
    await auth(t.teacher).audio(Buffer.from('x'.repeat(400))).expect(400);
    await auth(t.teacher).post('/media', { a: 1 }).expect(400);
    await auth(t.teacher).audio(Buffer.concat([AUDIO, Buffer.alloc(3 * 1024 * 1024)])).expect(413);
    id.audio = (await auth(t.teacher).audio(AUDIO).expect(201)).body.id;
    id.betaAudio = (await auth(t.beta).audio(AUDIO).expect(201)).body.id;
    id.globalAudio = (await auth(t.root).audio(AUDIO).expect(201)).body.id;
  });

  it('boshqa markaz audiosi ko\'rinmaydi va testga ulanmaydi', async () => {
    await auth(t.beta).get('/media/' + id.audio + '/link').expect(404);
    await auth(t.root).get('/media/' + id.audio + '/link').expect(404);
    await auth(t.teacher).get('/media/' + id.globalAudio + '/link').expect(200);
    await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.betaAudio })])).expect(400);
    await auth(t.root).post('/admin/tests', body([passage({ audioId: id.audio })])).expect(400);
  });

  it('imzosiz, buzilgan yoki eskirgan link ochilmaydi; bo\'lakli so\'rov ishlaydi', async () => {
    const { url } = (await auth(t.teacher).get('/media/' + id.audio + '/link').expect(200)).body;
    await http().get('/media/' + id.audio).expect(403);
    await http().get(url.replace(/sig=./, 'sig=_')).expect(403);
    await http().get(url.replace(id.audio, id.betaAudio)).expect(403);
    await http().get(new MediaSigner(SECRET).url(id.audio, Date.now() - 24 * 3_600_000)).expect(403);
    const full = await http().get(url).buffer(true).parse(binary).expect(200);
    expect(Buffer.compare(full.body, AUDIO)).toBe(0);
    expect(full.headers['content-type']).toBe('audio/mpeg');
    const part = await http().get(url).set('Range', 'bytes=3-12').buffer(true).parse(binary).expect(206);
    expect(Buffer.compare(part.body, AUDIO.subarray(3, 13))).toBe(0);
    expect(part.headers['content-range']).toBe('bytes 3-12/' + AUDIO.length);
    await http().get(url).set('Range', 'bytes=9999-').expect(416);
  });
});

describe('Matndan audio', () => {
  it('xodim yaratadi, audio o\'z markaziga tegishli bo\'ladi', async () => {
    const made = (await auth(t.teacher).post('/media/speech', { text: '  Merhaba, nasılsın?  ' }).expect(201)).body;
    expect(spoken).toEqual(['Merhaba, nasılsın?']);
    await auth(t.teacher).get('/media/' + made.id + '/link').expect(200);
    await auth(t.beta).get('/media/' + made.id + '/link').expect(404);
    await auth(t.teacher).post('/admin/tests', body([passage({ audioId: made.id })])).expect(201);
  });

  it('o\'quvchi yarata olmaydi; bo\'sh va juda uzun matn rad etiladi', async () => {
    await auth(t.student).post('/media/speech', { text: 'Merhaba' }).expect(403);
    await http().post('/media/speech').send({ text: 'Merhaba' }).expect(401);
    await auth(t.teacher).post('/media/speech', { text: '   ' }).expect(400);
    await auth(t.teacher).post('/media/speech', { text: 'a'.repeat(3001) }).expect(400);
    await auth(t.teacher).post('/media/speech', {}).expect(400);
    expect(spoken).toHaveLength(1);
  });

  it('ovoz dasturi bo\'lmasa tushunarli xato qaytadi, server yiqilmaydi', async () => {
    const broken = new SpeechService('turkprep-yoq-dastur', 'turkprep-yoq-dastur');
    for (let i = 0; i < 3; i++) {
      await expect(broken.synthesize('x'.repeat(2000))).rejects.toMatchObject({ status: 503 });
    }
  });
});

describe('Dinleme testi', () => {
  it('Okuma matni majburiy, aralash test bo\'lmaydi, transkript ixtiyoriy', async () => {
    await auth(t.teacher).post('/admin/tests', body([passage({ text: '  ' })])).expect(400);
    await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.audio }), passage({})])).expect(400);
    await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.audio, text: '' })])).expect(201);
    await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.audio, text: 'x'.repeat(20001) })])).expect(400);
    const created = (await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.audio })])).expect(201)).body;
    expect(created.skill).toBe('dinleme');
    id.test = created.id;
    await auth(t.teacher).post('/admin/tests/' + id.test + '/publish').expect(204);
  });

  it('imtihonda transkript va javob yuborilmaydi, audio 2 marta; yopilguncha tahlil yo\'q', async () => {
    const dueAt = new Date(Date.now() + 3_600_000).toISOString();
    id.exam = (await auth(t.teacher)
      .post('/assignments', { testId: id.test, groupId: id.group, kind: 'exam', dueAt }).expect(201)).body.id;
    const list = (await auth(t.student).get('/my/assignments').expect(200)).body;
    expect(list[0].skill).toBe('dinleme');
    const exam = await auth(t.student).post('/my/assignments/' + id.exam + '/start').expect(200);
    expect(exam.body.maxPlays).toBe(2);
    expect(exam.body.passages[0].text).toBe('');
    expect(JSON.stringify(exam.body)).not.toContain(TRANSCRIPT);
    await http().get(exam.body.passages[0].audioUrl).expect(200);
    const review = await auth(t.student).post('/my/assignments/' + id.exam + '/submit', { answers: [0] }).expect(200);
    expect(review.body.hiddenUntil).toBe(dueAt);
    expect(review.body.listening).toBeUndefined();
    expect(JSON.stringify(review.body)).not.toContain(TRANSCRIPT);
  });

  it('uy vazifasida cheklov yo\'q, topshirgach audio va matni ochiladi', async () => {
    const test = (await auth(t.teacher).post('/admin/tests', body([passage({ audioId: id.audio })])).expect(201)).body.id;
    await auth(t.teacher).post('/admin/tests/' + test + '/publish').expect(204);
    const hw = (await auth(t.teacher).post('/assignments', { testId: test, groupId: id.group }).expect(201)).body.id;
    const exam = (await auth(t.student).post('/my/assignments/' + hw + '/start').expect(200)).body;
    expect(exam.maxPlays).toBeNull();
    const review = (await auth(t.student).post('/my/assignments/' + hw + '/submit', { answers: [0] }).expect(200)).body;
    expect(review.listening).toEqual([{ title: 'Parca', transcript: TRANSCRIPT, audioUrl: expect.stringContaining(id.audio) }]);
  });
});
