import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not } from 'typeorm';
import type { AssignmentDto } from '@turkprep/shared';
import { Assignment, Attempt, Group, GroupStudent, Test } from '../entities/learning.entities';
import { stateOf } from './progress';
import { meanPercent, skillOf } from './scoring';

@Injectable()
export class AssignmentsService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  /** Berilgan vazifalar uchun nom va statistika (chaqiruvchi markaz bo'yicha saralab beradi) */
  async describe(items: Assignment[]): Promise<AssignmentDto[]> {
    if (!items.length) return [];
    const tests = await this.db.getRepository(Test).findBy({ id: In(items.map((a) => a.testId)) });
    const groups = await this.db.getRepository(Group).findBy({ id: In(items.map((a) => a.groupId)) });
    const members = await this.db.getRepository(GroupStudent).findBy({ groupId: In(groups.map((g) => g.id)) });
    const attempts = await this.db.getRepository(Attempt).findBy({
      assignmentId: In(items.map((a) => a.id)), submittedAt: Not(IsNull()),
    });
    return items.map((a) => {
      const done = attempts.filter((t) => t.assignmentId === a.id);
      // Guruhdan chiqarilgan, lekin topshirgan o'quvchi ham hisobda qoladi
      const people = new Set([
        ...members.filter((m) => m.groupId === a.groupId).map((m) => m.studentId),
        ...done.map((t) => t.studentId),
      ]);
      return {
        id: a.id,
        kind: a.kind,
        opensAt: a.opensAt?.toISOString() ?? null,
        state: stateOf(a),
        testId: a.testId,
        testTitle: tests.find((t) => t.id === a.testId)!.title,
        groupId: a.groupId,
        groupName: groups.find((g) => g.id === a.groupId)!.name,
        dueAt: a.dueAt?.toISOString() ?? null,
        studentCount: people.size,
        submittedCount: done.length,
        skill: skillOf(tests.find((t) => t.id === a.testId)!.content),
        pendingReview: done.filter((t) => t.score === null).length,
        averagePercent: meanPercent(done),
      };
    });
  }
}
