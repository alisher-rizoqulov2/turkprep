/** Toshkent vaqti (UTC+5, yozgi vaqt yo'q) bo'yicha kun va hafta chegaralari */
const OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const XP_PER_CORRECT = 10;
export const WEEKLY_GOAL = 3;

export const dayKey = (date: Date) => new Date(date.getTime() + OFFSET_MS).toISOString().slice(0, 10);

export function weekStart(now: Date): Date {
  const local = new Date(now.getTime() + OFFSET_MS);
  const midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const sinceMonday = (local.getUTCDay() + 6) % 7;
  return new Date(midnight - sinceMonday * DAY_MS - OFFSET_MS);
}

export function monthStart(now: Date): Date {
  const local = new Date(now.getTime() + OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - OFFSET_MS);
}

/** Ketma-ket mashq kunlari. Bugun hali ishlamagan bo'lsa, kechagacha bo'lgan qator saqlanadi. */
export function streakDays(days: Set<string>, now: Date): number {
  let cursor = now.getTime();
  if (!days.has(dayKey(new Date(cursor)))) cursor -= DAY_MS;
  let count = 0;
  while (days.has(dayKey(new Date(cursor)))) {
    count++;
    cursor -= DAY_MS;
  }
  return count;
}
