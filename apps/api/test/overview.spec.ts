import { STUDY_DAYS, studiedRecently } from '../src/learning/overview.service';

describe("O'qiyapti qoidasi", () => {
  const now = new Date('2026-06-30T12:00:00Z');
  const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);

  it('oxirgi 30 kunda ishlagan hisoblanadi, undan eskisi yoki umuman ishlamagani yo\'q', () => {
    expect(studiedRecently(daysAgo(0), now)).toBe(true);
    expect(studiedRecently(daysAgo(STUDY_DAYS), now)).toBe(true);
    expect(studiedRecently(daysAgo(STUDY_DAYS + 1), now)).toBe(false);
    expect(studiedRecently(null, now)).toBe(false);
    expect(studiedRecently(undefined, now)).toBe(false);
  });
});
