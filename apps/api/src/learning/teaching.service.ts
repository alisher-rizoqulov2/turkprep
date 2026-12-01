import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, In } from 'typeorm';
import type { Actor } from '../auth/decorators';
import { Group, GroupStudent } from '../entities/learning.entities';
import { User } from '../entities/user.entity';

/**
 * Xodim qaysi guruh va o'quvchilarni ko'ra olishining yagona manbai.
 * Markaz admini: o'z markazidagi hammasi. O'qituvchi: faqat o'ziga biriktirilgan guruhlar.
 * Ko'rinmaydigan narsa "topilmadi" bo'lib qaytadi.
 */
@Injectable()
export class TeachingService {
  constructor(@InjectDataSource() private readonly db: DataSource) {}

  private where(actor: Actor): { centerId: string; teacherId?: string } {
    const { centerId, role, id } = actor.user;
    if (!centerId || (role !== 'center_admin' && role !== 'teacher')) throw new ForbiddenException("Ruxsat yo'q");
    return role === 'teacher' ? { centerId, teacherId: id } : { centerId };
  }

  groups(actor: Actor): Promise<Group[]> {
    return this.db.getRepository(Group).find({ where: this.where(actor), order: { name: 'ASC' } });
  }

  async group(actor: Actor, id: string): Promise<Group> {
    const group = await this.db.getRepository(Group).findOneBy({ id, ...this.where(actor) });
    if (!group) throw new NotFoundException('Guruh topilmadi');
    return group;
  }

  members(groupIds: string[]): Promise<GroupStudent[]> {
    return groupIds.length
      ? this.db.getRepository(GroupStudent).findBy({ groupId: In(groupIds) })
      : Promise.resolve([]);
  }

  /** Markaz admini guruhsiz o'quvchini ham ko'radi, o'qituvchi esa faqat o'z guruhidagini */
  async student(actor: Actor, id: string): Promise<{ student: User; groups: Group[] }> {
    const visible = await this.groups(actor);
    const memberOf = (await this.members(visible.map((g) => g.id))).filter((m) => m.studentId === id);
    const groups = visible.filter((g) => memberOf.some((m) => m.groupId === g.id));
    if (actor.user.role === 'teacher' && !groups.length) throw new NotFoundException("O'quvchi topilmadi");
    const student = await this.db.getRepository(User).findOneBy({ id, centerId: actor.user.centerId!, role: 'student' });
    if (!student) throw new NotFoundException("O'quvchi topilmadi");
    return { student, groups };
  }
}
