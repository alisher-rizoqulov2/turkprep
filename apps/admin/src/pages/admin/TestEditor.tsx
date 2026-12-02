import { useState } from 'react';
import type { Passage, Question, TestDto, TestSkill, WritingTask } from '@turkprep/shared';
import { AudioField } from '../../audio';
import { ask } from '../../dialogs';
import { api } from '../../api';
import { PageHead } from '../../ui';

/** -1 = to'g'ri javob hali tanlanmagan */
const newQuestion = (): Question => ({ prompt: '', options: ['', '', ''], answer: -1 });
const newPassage = (): Passage => ({ title: '', text: '', questions: [newQuestion()] });

function problem(title: string, skill: TestSkill, passages: Passage[], task: WritingTask): string {
  if (!title.trim()) return 'Test nomini yozing';
  if (skill === 'yazma') {
    if (!task.prompt.trim()) return 'Topshiriq matnini yozing';
    return Number.isInteger(task.minWords) && task.minWords >= 1 && task.minWords <= 1000 ? '' : "Eng kam so'z soni 1 dan 1000 gacha bo'lsin";
  }
  const listening = skill === 'dinleme';
  let number = 0;
  for (const [i, p] of passages.entries()) {
    if (!p.title.trim()) return `${i + 1}-qismning sarlavhasi bo'sh`;
    if (listening && !p.audioId) return `${i + 1}-qismga audio yuklang`;
    if (!listening && !p.text.trim()) return `${i + 1}-matn bo'sh`;
    for (const q of p.questions) {
      number++;
      if (!q.prompt.trim() || q.options.some((o) => !o.trim())) return `${number}-savolda bo'sh maydon bor`;
      if (q.answer < 0) return `${number}-savolda to'g'ri javobni belgilang`;
    }
  }
  return '';
}

export function TestEditor({ test, initialSkill = 'okuma', onClose }: { test: TestDto | null; initialSkill?: TestSkill; onClose: () => void }) {
  const [title, setTitle] = useState(test?.title ?? '');
  const [level, setLevel] = useState(test?.level ?? 'B1');
  const [duration, setDuration] = useState(test?.durationMin ?? 20);
  const [passages, setPassages] = useState<Passage[]>(test?.content.passages.length ? test.content.passages : [newPassage()]);
  const [task, setTask] = useState<WritingTask>(test?.content.writing ?? { prompt: '', minWords: 50 });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [skill, setSkill] = useState<TestSkill>(test?.skill ?? initialSkill);
  const listening = skill === 'dinleme';
  const writing = skill === 'yazma';
  const speaking = skill === 'konusma';
  const [prompt, setPrompt] = useState(test?.content.speaking?.prompt ?? '');
  const snapshot = JSON.stringify([skill, title, level, duration, passages, task, prompt]);
  const [initial] = useState(snapshot);

  const setPassage = (i: number, patch: Partial<Passage>) =>
    setPassages((all) => all.map((p, n) => (n === i ? { ...p, ...patch } : p)));
  const setQuestion = (i: number, j: number, patch: Partial<Question>) =>
    setPassage(i, { questions: passages[i].questions.map((q, n) => (n === j ? { ...q, ...patch } : q)) });

  async function save() {
    const invalid = speaking ? (!title.trim() || !prompt.trim() ? 'Test nomi va gapirish mavzusini yozing' : '') : problem(title, skill, passages, task);
    if (invalid) return setError(invalid);
    setBusy(true);
    setError('');
    try {
      // Okuma'ga qaytarilgan bo'lsa, oldin yuklangan audio testga ulanib qolmasin
      const clean = listening ? passages : passages.map(({ audioId: _, ...p }) => p);
      const content = speaking ? { passages: [], speaking: { prompt: prompt.trim() } } : writing ? { passages: [], writing: task } : { passages: clean };
      const body = { title, level, durationMin: duration, content };
      await api(test ? 'PUT' : 'POST', test ? `/admin/tests/${test.id}` : '/admin/tests', body);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const cancel = async () => {
    if (snapshot === initial || await ask('Saqlamasdan chiqilsinmi?', "O'zgarishlar yo'qoladi.", 'Chiqish')) onClose();
  };

  return (
    <>
      <PageHead title={test ? 'Testni tahrirlash' : 'Yangi test'} sub="Avval qoralama saqlanadi, tekshirib keyin e'lon qilasiz">
        <button className="ghost" onClick={cancel}>Orqaga</button>
        <button onClick={save} disabled={busy}>{busy ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      </PageHead>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="stack">
        <div className="card pad fields">
          <label>
            <span>Turi</span>
            <select value={skill} onChange={(e) => setSkill(e.target.value as TestSkill)}>
              <option value="okuma">O'qish (Okuma)</option>
              <option value="dinleme">Tinglash (Dinleme)</option>
              <option value="konusma">Gapirish (Konuşma)</option>
              <option value="yazma">Yozish (Yazma)</option>
            </select>
          </label>
          <label><span>Test nomi</span><input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} /></label>
          <div className="two">
            <label>
              <span>Daraja</span>
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {['A1', 'A2', 'B1', 'B2', 'C1'].map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label><span>Vaqt (daqiqa)</span><input type="number" min={1} max={240} value={duration} onChange={(e) => setDuration(Number(e.target.value))} /></label>
          </div>
        </div>

        {writing && (
          <div className="card pad fields">
            <label>
              <span>Topshiriq (o'quvchi shuni ko'radi)</span>
              <textarea rows={6} maxLength={3000} value={task.prompt} onChange={(e) => setTask({ ...task, prompt: e.target.value })} />
            </label>
            <label>
              <span>Eng kam so'z soni</span>
              <input type="number" min={1} max={1000} value={task.minWords} onChange={(e) => setTask({ ...task, minWords: Number(e.target.value) })} />
            </label>
            <p className="muted">Yozma ishni o'qituvchi tekshirib, 0–100 ball qo'yadi. U erkin mashqqa chiqmaydi, faqat vazifa yoki imtihon qilib beriladi.</p>
          </div>
        )}

        {speaking && <label className="card pad"><span>Gapirish mavzusi va savollar</span><textarea rows={6} maxLength={3000} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></label>}
        {!speaking && !writing && passages.map((p, i) => (
          <div className="card pad fields" key={i}>
            <div className="row between">
              <h3>{i + 1}-{listening ? 'audio' : 'matn'}</h3>
              {passages.length > 1 && (
                <button className="ghost small" onClick={async () => {
                  if (await ask("Bu qism o'chirilsinmi?", "Matni va savollari ham o'chadi.", "O'chirish")) setPassages((all) => all.filter((_, n) => n !== i));
                }}>
                  Matnni o'chirish
                </button>
              )}
            </div>
            <label><span>Sarlavha</span><input value={p.title} onChange={(e) => setPassage(i, { title: e.target.value })} /></label>
            <label>
              <span>{listening ? "Audio matni, turkcha (o'quvchi faqat topshirgandan keyin ko'radi)" : "O'qish matni (turkcha)"}</span>
              <textarea rows={listening ? 5 : 8} lang="tr" value={p.text} onChange={(e) => setPassage(i, { text: e.target.value })} />
            </label>
            {listening && <AudioField audioId={p.audioId} text={p.text} onChange={(audioId) => setPassage(i, { audioId })} />}

            {p.questions.map((q, j) => (
              <div className="question" key={j}>
                <div className="row between">
                  <b>{j + 1}-savol</b>
                  {p.questions.length > 1 && (
                    <button className="link" onClick={() => setPassage(i, { questions: p.questions.filter((_, n) => n !== j) })}>O'chirish</button>
                  )}
                </div>
                <input aria-label="Savol matni" placeholder="Savol matni" value={q.prompt} onChange={(e) => setQuestion(i, j, { prompt: e.target.value })} />
                <small className="muted">To'g'ri javobni doiracha bilan belgilang</small>
                {q.options.map((o, k) => (
                  <div className="option" key={k}>
                    <input type="radio" name={`answer-${i}-${j}`} aria-label={`${k + 1}-variant to'g'ri`} checked={q.answer === k} onChange={() => setQuestion(i, j, { answer: k })} />
                    <input aria-label={`${k + 1}-variant`} placeholder={`${k + 1}-variant`} value={o} onChange={(e) => setQuestion(i, j, { options: q.options.map((x, n) => (n === k ? e.target.value : x)) })} />
                    {q.options.length > 2 && (
                      <button className="link" onClick={() => setQuestion(i, j, {
                        options: q.options.filter((_, n) => n !== k),
                        answer: q.answer === k ? -1 : q.answer > k ? q.answer - 1 : q.answer,
                      })}>×</button>
                    )}
                  </div>
                ))}
                {q.options.length < 6 && <div><button className="link" onClick={() => setQuestion(i, j, { options: [...q.options, ''] })}>+ Variant</button></div>}
                <input aria-label="Izoh" placeholder="Izoh (o'quvchi topshirgandan keyin ko'radi, ixtiyoriy)" value={q.explanation ?? ''} onChange={(e) => setQuestion(i, j, { explanation: e.target.value || undefined })} />
              </div>
            ))}
            <div><button className="ghost" onClick={() => setPassage(i, { questions: [...p.questions, newQuestion()] })}>+ Savol qo'shish</button></div>
          </div>
        ))}
        <div className="row between">
          {writing || speaking ? <span /> : <button className="ghost" onClick={() => setPassages([...passages, newPassage()])}>+ Yana {listening ? 'audio' : 'matn'} qo'shish</button>}
          <button onClick={save} disabled={busy}>Saqlash</button>
        </div>
      </div>
    </>
  );
}
