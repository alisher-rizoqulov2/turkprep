import type { DataSourceOptions } from 'typeorm';
import { SupportThread, SupportMessage } from './entities/support.entity';
import { Support1796040800000 } from './migrations/1796040800000-Support';
import { CenterAnnouncement, StudentNoticeRead } from './entities/notices.entity';
import { Notices1796040900000 } from './migrations/1796040900000-Notices';
import { TelegramRecovery1796041000000 } from './migrations/1796041000000-TelegramRecovery';
import { Center } from './entities/center.entity';
import { Assignment, Attempt, Group, GroupStudent, Test } from './entities/learning.entities';
import { PracticeAttempt } from './entities/practice.entity';
import { Practice1796040300000 } from './migrations/1796040300000-Practice';
import { Teaching1796040400000 } from './migrations/1796040400000-Teaching';
import { Session } from './entities/session.entity';
import { Speaking1796040700000 } from './migrations/1796040700000-Speaking';
import { Writing1796040600000 } from './migrations/1796040600000-Writing';
import { Media } from './entities/media.entity';
import { Media1796040500000 } from './migrations/1796040500000-Media';
import { User } from './entities/user.entity';
import { Init1796040000000 } from './migrations/1796040000000-Init';
import { PasswordCopy1796040100000 } from './migrations/1796040100000-PasswordCopy';
import { Learning1796040200000 } from './migrations/1796040200000-Learning';

export const typeormOptions = (url: string): DataSourceOptions => ({
  type: 'postgres',
  url,
  entities: [Center, User, Session, Group, GroupStudent, Test, Assignment, Attempt, PracticeAttempt, Media, SupportThread, SupportMessage, CenterAnnouncement, StudentNoticeRead],
  migrations: [Init1796040000000, PasswordCopy1796040100000, Learning1796040200000, Practice1796040300000, Teaching1796040400000, Media1796040500000, Writing1796040600000, Speaking1796040700000, Support1796040800000, Notices1796040900000, TelegramRecovery1796041000000],
  uuidExtension: 'pgcrypto',
  installExtensions: false,
  synchronize: false, // baza faqat migratsiya orqali o'zgaradi
});
