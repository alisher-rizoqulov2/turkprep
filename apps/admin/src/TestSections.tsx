import type { TestSkill, TestSummaryDto } from '@turkprep/shared';
import { SKILL_LABEL } from './audio';

export type TestSection = TestSkill | '';

const skills: TestSkill[] = ['okuma', 'dinleme', 'yazma', 'konusma'];

export function TestSections({ tests, section, onChange }: {
  tests: TestSummaryDto[];
  section: TestSection;
  onChange: (section: TestSection) => void;
}) {
  const counts = { okuma: 0, dinleme: 0, yazma: 0, konusma: 0 };
  for (const test of tests) counts[test.skill]++;
  const options = [
    { value: '' as const, label: 'Barchasi', count: tests.length },
    ...skills.map((skill) => ({ value: skill, label: SKILL_LABEL[skill], count: counts[skill] })),
  ];

  return (
    <div className="tabs test-sections" role="group" aria-label="Test bo'limlari">
      {options.map(({ value, label, count }) => (
        <button type="button" key={value} className={section === value ? 'active' : ''} aria-pressed={section === value} onClick={() => onChange(value)}>
          {label} <span className="muted">{count}</span>
        </button>
      ))}
    </div>
  );
}