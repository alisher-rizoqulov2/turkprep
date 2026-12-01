import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import type { AttentionDto } from '@turkprep/shared';
import { Assignment, Attempt, Group, GroupStudent } from '../entities/learning.entities';
import { User } from '../entities/user.entity';
import { averageOf, Cell, cellOf } from './progress';
import { ResultsService, Submission } from './results.service';

export interface StudentWork {
  student: User;
  cells: Cell[];
  /** Vazifa va erkin mashq birga, eskisidan yangisiga */
  submissions: Submission[];
}

const DAY_MS = 86_400_000;

@Injectable()
export class InsightsService {
  constructor(
    @InjectDataSource() private readonly db: DataSource,
    private readonly results: ResultsService,
  ) {}

  /** Chaqiruvchi guruhlarni ruxsat bo'yicha saralab beradi; faqat shu guruh vazifalari hisobga olinadi */
  async work(groups: Group[], members: GroupStudent[], studentIds: string[]) {
    const assignments = groups.length
      ? await this.db.getRepository(Assignment).find({
          where: { groupId: In(groups.map((g) => g.id)) }, order: { createdAt: 'ASC' },
        })
      : [];
    const attempts = assignments.length && studentIds.length
      ? await this.db.getRepository(Attempt).findBy({
          assignmentId: In(assignments.map((a) => a.id)), studentId: In(studentIds),
        })
      : [];
    const students = studentIds.length
      ? await this.db.getRepository(User).find({ where: { id: In(studentIds) }, order: { fullName: 'ASC' } })
      : [];
    const own = new Set(assignments.map((a) => a.id));
    // Boshqa (ko'rinmaydigan) guruh vazifalari chiqarib tashlanadi, mashq esa qoladi
    const submissions = (await this.results.submissions(studentIds))
      .filter((s) => s.kind === 'practice' || own.has(s.refId));
    const now = new Date();
    const list: StudentWork[] = students.map((student) => ({
      student,
      cells: assignments
        .map((a) => cellOf(a, student.id, members, attempts, now))
        .filter((c): c is Cell => c !== null),
      submissions: submissions.filter((s) => s.studentId === student.id),
    }));
    return { assignments, attempts, list };
  }

  /** Ustozning e'tibori kerak bo'lgan o'quvchilar, sababi bilan */
  attention(list: StudentWork[], now = new Date()): AttentionDto[] {
    const found: (AttentionDto & { weight: number })[] = [];
    for (const { student, cells, submissions } of list) {
      if (!student.isActive || !cells.length) continue;
      const reasons: string[] = [];
      const missed = cells.filter(
        (c) => c.status === 'missed' && now.getTime() - c.assignment.dueAt!.getTime() <= 30 * DAY_MS,
      ).length;
      if (missed) reasons.push(`${missed} ta vazifani bajarmagan`);
      const recent = submissions.slice(-5);
      const average = averageOf(recent);
      if (average !== null && average < 50) reasons.push(`so'nggi natijalari past: ${average}%`);
      const last = submissions.at(-1)?.submittedAt;
      const waiting = cells.some(
        (c) => c.status !== 'done' && c.status !== 'late' && now.getTime() - c.assignment.createdAt.getTime() > 7 * DAY_MS,
      );
      if (waiting && (!last || now.getTime() - last.getTime() > 7 * DAY_MS)) reasons.push('7 kundan beri faol emas');
      if (reasons.length) {
        found.push({ studentId: student.id, fullName: student.fullName, reasons, weight: missed * 10 + reasons.length });
      }
    }
    return found.sort((a, b) => b.weight - a.weight).slice(0, 15).map(({ weight: _, ...row }) => row);
  }
}
