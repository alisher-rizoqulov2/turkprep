import type { ExamDto, Question, ReviewDto, TestContent } from '@turkprep/shared';

export const questionsOf = (content: TestContent): Question[] => content.passages.flatMap((p) => p.questions);

export const percent = (part: number, whole: number): number | null =>
  whole > 0 ? Math.round((part / whole) * 100) : null;

/** Faqat ruxsat etilgan maydonlar ko'chiriladi: yangi maxfiy maydon qo'shilsa ham o'quvchiga chiqmaydi */
export function toExam(title: string, secondsLeft: number, content: TestContent): ExamDto {
  return {
    title,
    secondsLeft,
    passages: content.passages.map((p) => ({
      title: p.title,
      text: p.text,
      questions: p.questions.map((q) => ({ prompt: q.prompt, options: q.options })),
    })),
  };
}

export function scoreOf(content: TestContent, answers: (number | null)[]): number {
  return questionsOf(content).reduce((sum, q, i) => sum + (answers[i] === q.answer ? 1 : 0), 0);
}

export function toReview(content: TestContent, answers: (number | null)[], score: number, isLate: boolean): ReviewDto {
  const questions = questionsOf(content);
  return {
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
