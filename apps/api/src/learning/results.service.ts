import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { Assignment, Attempt, Test } from '../entities/learning.entities';
import { PracticeAttempt } from '../entities/practice.entity';
import { XP_PER_CORRECT } from './stats';

export interface Submission {
  kind: 'assignment' | 'practice';
  /** assignment bo'lsa vazifa id si, practice bo'lsa test id si */
  refId: string;
  testId: string;
  studentId: string;
  score: number;
  total: number;
  /** Reyting XP uchun to\'g\'ri javoblar soni; yozma ishda 0-10 */
  points: number;
  submittedAt: Date;
}

@Injectable()
export class ResultsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Berilgan o'quvchilarning barcha topshirishlari, eng eskisidan */
  async submissions(studentIds: string[]): Promise<Submission[]> {
    if (!studentIds.length) return [];
    const where = { studentId: In(studentIds), submittedAt: Not(IsNull()) };
    // Baho kutayotgan yozma ishda ball yo\'q, u baholangach qo\'shiladi
    const assigned = await this.db.getRepository(Attempt).findBy({ ...where, score: Not(IsNull()) });
    const practiced = await this.db.getRepository(PracticeAttempt).findBy(where);
    const assignments = assigned.length
      ? await this.db.getRepository(Assignment).findBy({ id: In(assigned.map((a) => a.assignmentId)) })
      : [];
    return [
      ...assigned.map((a): Submission => ({
        kind: 'assignment',
        refId: a.assignmentId,
        testId: assignments.find((x) => x.id === a.assignmentId)!.testId,
        studentId: a.studentId,
        score: a.score!,
        total: a.total!,
        points: a.essay === null ? a.score! : Math.round(a.score! / 10),
        submittedAt: a.submittedAt!,
      })),
      ...practiced.map((p): Submission => ({
        kind: 'practice',
        refId: p.testId,
        testId: p.testId,
        studentId: p.studentId,
        score: p.score!,
        total: p.total!,
        points: p.score!,
        submittedAt: p.submittedAt!,
      })),
    ].sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());
  }

  async answersOf(s: Submission): Promise<(number | null)[]> {
    const row = s.kind === 'assignment'
      ? await this.db.getRepository(Attempt).findOneBy({ assignmentId: s.refId, studentId: s.studentId })
      : await this.db.getRepository(PracticeAttempt).findOneBy({
          testId: s.testId, studentId: s.studentId, submittedAt: s.submittedAt,
        });
    return row?.answers ?? [];
  }

  async titles(testIds: string[]): Promise<Map<string, Test>> {
    const tests = testIds.length ? await this.db.getRepository(Test).findBy({ id: In(testIds) }) : [];
    return new Map(tests.map((t) => [t.id, t]));
  }
}

/**
 * Har bir test uchun faqat birinchi topshirish ball beradi: javoblarni ko'rgach qayta ishlab
 * reytingda yuqorilab bo'lmaydi. `list` vaqt bo'yicha tartiblangan bo'lishi kerak.
 */
export function scoringSubmissions(list: Submission[]): Submission[] {
  const seen = new Set<string>();
  return list.filter((s) => {
    const key = `${s.studentId}:${s.testId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export const xpOf = (list: Submission[]) => list.reduce((sum, s) => sum + s.points * XP_PER_CORRECT, 0);
