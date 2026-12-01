import type { AssignmentState, CellStatus } from '@turkprep/shared';
import type { Assignment, Attempt, GroupStudent } from '../entities/learning.entities';
import { meanPercent, percent } from './scoring';

export function stateOf(a: Pick<Assignment, 'opensAt' | 'dueAt'>, now = new Date()): AssignmentState {
  if (a.opensAt && a.opensAt > now) return 'scheduled';
  if (a.dueAt && a.dueAt < now) return 'closed';
  return 'open';
}

/** Imtihon yopilmaguncha to'g'ri javoblar ko'rsatilmaydi */
export const answersHidden = (a: Pick<Assignment, 'kind' | 'dueAt'>, now = new Date()) =>
  a.kind === 'exam' && !!a.dueAt && a.dueAt > now;

export interface Cell {
  assignment: Assignment;
  status: CellStatus;
  attempt?: Attempt;
}

/**
 * Bitta o'quvchining bitta vazifadagi holati. null: bu vazifa unga tegishli emas
 * (guruh a'zosi emas, yoki vazifa yopilgandan keyin qo'shilgan).
 */
export function cellOf(
  assignment: Assignment, studentId: string, members: GroupStudent[], attempts: Attempt[], now = new Date(),
): Cell | null {
  const attempt = attempts.find((t) => t.assignmentId === assignment.id && t.studentId === studentId);
  if (attempt?.submittedAt) return { assignment, attempt, status: attempt.isLate ? 'late' : 'done' };
  const member = members.find((m) => m.groupId === assignment.groupId && m.studentId === studentId);
  if (!member) return null;
  if (assignment.dueAt && assignment.dueAt < now) {
    return member.joinedAt > assignment.dueAt ? null : { assignment, attempt, status: 'missed' };
  }
  return { assignment, attempt, status: attempt ? 'started' : 'pending' };
}

const isDone = (c: Cell) => c.status === 'done' || c.status === 'late';

export const averageOf = meanPercent;

/**
 * Oylik reyting. Mavjud qismlar bo'yicha o'rtacha (yo'q qism hisobdan chiqadi):
 * imtihon 50%, uy vazifasi natijasi 30%, bajarilganlik 20%.
 * Yopilgan va topshirilmagan imtihon 0 ball. Hali ochiq, topshirilmagan ishlar hisoblanmaydi.
 */
export function monthlyScore(cells: Cell[]) {
  const counted = cells.filter((c) => isDone(c) || c.status === 'missed');
  const mean = (values: number[]) => (values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null);
  // Baho kutayotgan yozma ish bajarilgan hisoblanadi, lekin o'rtachaga hali kirmaydi
  const graded = counted.filter((c) => !isDone(c) || c.attempt!.score !== null);
  const examAverage = mean(graded.filter((c) => c.assignment.kind === 'exam')
    .map((c) => (isDone(c) ? percent(c.attempt!.score!, c.attempt!.total!)! : 0)));
  const homeworkAverage = mean(graded.filter((c) => c.assignment.kind === 'homework' && isDone(c))
    .map((c) => percent(c.attempt!.score!, c.attempt!.total!)!));
  const done = counted.filter(isDone).length;
  const completion = percent(done, counted.length);
  const parts = ([[examAverage, 50], [homeworkAverage, 30], [completion, 20]] as [number | null, number][])
    .filter((p): p is [number, number] => p[0] !== null);
  const weight = parts.reduce((n, [, w]) => n + w, 0);
  const rating = weight ? Math.round(parts.reduce((n, [v, w]) => n + v * w, 0) / weight) : null;
  return { examAverage, homeworkAverage, completion, done, counted: counted.length, rating };
}
