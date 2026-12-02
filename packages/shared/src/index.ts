// Faqat turlar (type). Server, web panel va mobil ilova uchun umumiy.
export type Role = 'super_admin' | 'center_admin' | 'teacher' | 'student';

export interface MeDto {
  id: string;
  login: string;
  fullName: string;
  role: Role;
  mustChangePassword: boolean;
  center: { id: string; name: string; code: string } | null;
}

export interface TokensDto {
  accessToken: string;
  refreshToken: string;
}

export interface CenterDto {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  expiresAt: string | null;
  studentLimit: number | null;
  aiMonthlyLimit: number;
  maxStudentDevices: number;
  forcePasswordChange: boolean;
  studentCount: number;
}

export interface UserDto {
  phone?: string | null;
  id: string;
  login: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface Question {
  prompt: string;
  options: string[];
  /** To'g'ri variant tartib raqami (0 dan) */
  answer: number;
  explanation?: string;
}

export type TestSkill = 'okuma' | 'dinleme' | 'yazma' | 'konusma';

/** Yozma topshiriq: o'quvchi matn yozadi, o'qituvchi 0-100 ball qo'yadi */
export interface WritingTask {
  prompt: string;
  minWords: number;
}

/** O'qituvchi tekshiradigan bitta yozma ish */
export interface EssayDto {
  studentId: string;
  fullName: string;
  prompt: string;
  minWords: number;
  text: string;
  submittedAt: string;
  isLate: boolean;
  grade: number | null;
  feedback: string | null;
}

export interface Passage {
  title: string;
  /** Okuma: o'qish matni. Dinleme: audio matni (ixtiyoriy), o'quvchiga test paytida yuborilmaydi. */
  text: string;
  audioId?: string;
  questions: Question[];
}

export interface TestContent {
  /** Yozma topshiriqda bo\'sh */
  passages: Passage[];
  speaking?: { prompt: string };
  writing?: WritingTask;
}

export interface TestSummaryDto {
  id: string;
  skill: TestSkill;
  title: string;
  level: string;
  durationMin: number;
  isPublished: boolean;
  questionCount: number;
  assignmentCount: number;
  /** global: umumiy baza, center: markazning o'z testi */
  scope: 'global' | 'center';
  canEdit: boolean;
}

export interface TestDto extends TestSummaryDto {
  content: TestContent;
}

export interface GroupDto {
  id: string;
  name: string;
  teacherId: string | null;
  teacherName: string | null;
  studentIds: string[];
}

export type AssignmentKind = 'homework' | 'exam';
export type AssignmentState = 'scheduled' | 'open' | 'closed';
export type CellStatus = 'done' | 'late' | 'started' | 'pending' | 'missed';

export interface AssignmentDto {
  id: string;
  kind: AssignmentKind;
  opensAt: string | null;
  state: AssignmentState;
  testId: string;
  testTitle: string;
  groupId: string;
  groupName: string;
  dueAt: string | null;
  studentCount: number;
  submittedCount: number;
  skill: TestSkill;
  /** Baho kutayotgan yozma ishlar */
  pendingReview: number;
  averagePercent: number | null;
}

export type AttemptStatus = 'new' | 'started' | 'done';

export interface ResultRowDto {
  /** Yozma ish topshirilgan, baho hali qo\'yilmagan */
  needsReview: boolean;
  studentId: string;
  fullName: string;
  login: string;
  status: AttemptStatus;
  score: number | null;
  total: number | null;
  submittedAt: string | null;
  isLate: boolean;
}

export interface ResultsDto {
  assignment: AssignmentDto;
  rows: ResultRowDto[];
  questions: { prompt: string; correctPercent: number | null }[];
}

/** Guruh bo'yicha qisqa holat. O'rtacha natija faqat shu guruh vazifalaridan. */
export interface GroupRowDto {
  id: string;
  name: string;
  teacherName: string | null;
  students: number;
  studying: number;
  assignments: number;
  averagePercent: number | null;
}

export interface OverviewStudentDto {
  id: string;
  fullName: string;
  login: string;
  isActive: boolean;
  /** Faol akkaunt va oxirgi 30 kunda kamida bitta test topshirgan */
  isStudying: boolean;
  groups: string[];
  submissions: number;
  averagePercent: number | null;
  lastActivityAt: string | null;
}

export interface OverviewTeacherDto {
  id: string;
  fullName: string;
  login: string;
  isActive: boolean;
  groups: string[];
  students: number;
}

/** Super admin uchun bitta markazning tarkibi (parolsiz, faqat ko'rish) */
export interface CenterOverviewDto {
  id: string;
  name: string;
  code: string;
  isOpen: boolean;
  students: number;
  studying: number;
  withoutGroup: number;
  teachers: number;
  groups: number;
  studentRows: OverviewStudentDto[];
  teacherRows: OverviewTeacherDto[];
  groupRows: GroupRowDto[];
}

export interface CenterRowDto {
  id: string;
  name: string;
  code: string;
  isOpen: boolean;
  students: number;
  studying: number;
  teachers: number;
  groups: number;
  submissions: number;
}

export interface CenterDashboardDto {
  /** Baho kutayotgan yozma ishlar */
  pendingReview: number;
  students: number;
  studying: number;
  /** O'qituvchi uchun har doim 0: u faqat o'z guruhlarini ko'radi */
  withoutGroup: number;
  groupRows: GroupRowDto[];
  teachers: number;
  groups: number;
  assignments: number;
  submissions: number;
  averagePercent: number | null;
  recent: { studentName: string; testTitle: string; score: number; total: number; submittedAt: string }[];
  attention: AttentionDto[];
}

export interface AdminDashboardDto {
  centers: number;
  activeCenters: number;
  students: number;
  teachers: number;
  studying: number;
  publishedTests: number;
  /** Vazifa va erkin mashq birga */
  submissions: number;
  centerRows: CenterRowDto[];
}

export interface MyAssignmentDto {
  id: string;
  skill: TestSkill;
  kind: AssignmentKind;
  opensAt: string | null;
  isUpcoming: boolean;
  title: string;
  level: string;
  durationMin: number;
  questionCount: number;
  dueAt: string | null;
  status: AttemptStatus;
  isOverdue: boolean;
  score: number | null;
  total: number | null;
}

/** Ishlash uchun test: to'g'ri javob va izohlar yuborilmaydi */
export interface ExamDto {
  title: string;
  secondsLeft: number;
  /** audioUrl: server manziliga qo'shiladigan imzolangan yo'l */
  passages: { title: string; text: string; audioUrl?: string; questions: { prompt: string; options: string[] }[] }[];
  speaking?: { prompt: string };
  writing?: WritingTask & { draft: string };
  /** Audioni necha marta eshitish mumkin; null = cheklovsiz */
  maxPlays: number | null;
}

export interface ReviewDto {
  /** Imtihon yopilmagan: javoblar shu vaqtda ochiladi, questions bo'sh */
  hiddenUntil?: string | null;
  /** Yozma ish: graded false bo'lsa score/total ma'nosiz. Imtihon ochiq turganda baho ko'rsatilmaydi. */
  speaking?: { graded: boolean; feedback: string | null };
  writing?: { prompt: string; text: string; graded: boolean; feedback: string | null };
  /** Dinleme tahlili: audio va uning matni. Javoblar yopiq turganda bo'lmaydi. */
  listening?: { title: string; audioUrl: string; transcript: string }[];
  score: number;
  total: number;
  isLate: boolean;
  questions: { prompt: string; options: string[]; answer: number; chosen: number | null; explanation?: string }[];
}

export type PracticeStatus = 'new' | 'started' | 'done' | 'locked';

export interface PracticeItemDto {
  testId: string;
  skill: TestSkill;
  title: string;
  level: string;
  durationMin: number;
  questionCount: number;
  status: PracticeStatus;
  attempts: number;
  bestPercent: number | null;
}

export interface HistoryItemDto {
  kind: 'assignment' | 'practice';
  skill: TestSkill;
  /** assignment bo'lsa vazifa id si, practice bo'lsa test id si */
  refId: string;
  title: string;
  level: string;
  score: number;
  total: number;
  submittedAt: string;
}

export interface OverviewDto {
  completed: number;
  averagePercent: number | null;
  xp: number;
  streakDays: number;
  weekCompleted: number;
  weekGoal: number;
  /** Toshkent vaqti bo'yicha, YYYY-MM-DD */
  today: string;
  activeDays: string[];
  history: HistoryItemDto[];
}

export interface LeaderRowDto {
  rank: number;
  name: string;
  xp: number;
  tests: number;
  isMe: boolean;
}

export interface LeaderboardDto {
  period: 'week' | 'month' | 'all';
  rows: LeaderRowDto[];
  me: LeaderRowDto;
}

export interface AttentionDto {
  studentId: string;
  fullName: string;
  reasons: string[];
}

export interface GroupOverviewDto {
  group: { id: string; name: string; teacherName: string | null };
  assignments: AssignmentDto[];
  students: {
    id: string;
    fullName: string;
    login: string;
    isActive: boolean;
    assigned: number;
    done: number;
    missed: number;
    averagePercent: number | null;
    practiceCount: number;
    lastActivityAt: string | null;
    cells: Record<string, { status: CellStatus; percent: number | null }>;
  }[];
}

export interface StudentWorkItemDto {
  title: string;
  kind: AssignmentKind | 'practice';
  status: CellStatus;
  score: number | null;
  total: number | null;
  date: string;
}

export interface MistakeDto {
  testTitle: string;
  prompt: string;
  chosen: string | null;
  correct: string;
}

export interface StudentProfileDto {
  id: string;
  fullName: string;
  login: string;
  isActive: boolean;
  groups: string[];
  done: number;
  missed: number;
  averagePercent: number | null;
  practiceCount: number;
  streakDays: number;
  lastActivityAt: string | null;
  items: StudentWorkItemDto[];
  mistakes: MistakeDto[];
}

export interface MonthlyReportDto {
  month: string;
  exams: number;
  homeworks: number;
  rows: {
    rank: number | null;
    studentId: string;
    fullName: string;
    groups: string[];
    examAverage: number | null;
    homeworkAverage: number | null;
    completion: number | null;
    done: number;
    counted: number;
    practiceCount: number;
    rating: number | null;
  }[];
}

export interface NoticeDto {
  key: string;
  title: string;
  text: string;
  date: string;
  read: boolean;
}