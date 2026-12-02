import type { ExamDto, Question, ReviewDto, TestContent, TestSkill } from '@turkprep/shared';

export const questionsOf = (content: TestContent): Question[] => content.passages.flatMap((p) => p.questions);

export const skillOf = (content: TestContent): TestSkill =>
  content.speaking ? 'konusma' : content.writing ? 'yazma' : content.passages.some((p) => p.audioId) ? 'dinleme' : 'okuma';

/** O'rtacha natijada har bir ish teng: 100 ballik insho 5 savolli testni bosib ketmaydi. Baholanmagani kirmaydi. */
export function meanPercent(list: { score: number | null; total: number | null }[]): number | null {
  const values = list.flatMap((a) => (a.score !== null && a.total ? [(a.score / a.total) * 100] : []));
  return values.length ? Math.round(values.reduce((n, v) => n + v, 0) / values.length) : null;
}

export const percent = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

/** Faqat ruxsat etilgan maydonlar ko'chiriladi: yangi maxfiy maydon qo'shilsa ham o'quvchiga chiqmaydi */
export function toExam(
  title: string, secondsLeft: number, content: TestContent, audioUrl: (id: string) => string, maxPlays: number | null,
): ExamDto {
  return {
    title,
    secondsLeft,
    maxPlays: skillOf(content) === 'dinleme' ? maxPlays : null,
    passages: content.passages.map((p) => ({
      title: p.title,
      // Audio matni javoblarni ochib qo'yardi, shuning uchun yuborilmaydi
      text: p.audioId ? '' : p.text,
      ...(p.audioId ? { audioUrl: audioUrl(p.audioId) } : {}),
      questions: p.questions.map((q) => ({ prompt: q.prompt, options: q.options })),
    })),
  };
}

export function scoreOf(content: TestContent, answers: (number | null)[]): number {
  return questionsOf(content).reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
}

export function toReview(
  content: TestContent, answers: (number | null)[], score: number, isLate: boolean, audioUrl: (id: string) => string,
): ReviewDto {
  const questions = questionsOf(content);
  const listening = content.passages.flatMap((p) =>
    p.audioId ? [{ title: p.title, audioUrl: audioUrl(p.audioId), transcript: p.text }] : []);
  return {
    ...(listening.length ? { listening } : {}),
    score,
    total: questions.length,
    isLate,
    questions: questions.map((q, i) => ({
      prompt: q.prompt,
      options: q.options,
      answer: q.answer,
      chosen: answers[i] ?? null,
      explanation: q.explanation,
    })),
  };
}
