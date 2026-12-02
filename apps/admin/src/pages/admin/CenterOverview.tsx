import { useState } from 'react';
import type { CenterOverviewDto, OverviewStudentDto } from '@turkprep/shared';
import { Badge, Empty, formatDate, Loading, matches, Percent, Person, Search, Select, Stat, useLoad } from '../../ui';
import { GroupTable } from '../GroupTable';

const FILTERS: [string, string][] = [
  ['', 'Hamma o\'quvchilar'],
  ['studying', "O'qiyapti"],
  ['idle', "30 kunda ishlamagan"],
  ['nogroup', 'Guruhsiz'],
  ['blocked', 'Bloklangan'],
];

const fits = (s: OverviewStudentDto, filter: string) =>
  filter === 'studying' ? s.isStudying
    : filter === 'idle' ? s.isActive && !s.isStudying
      : filter === 'nogroup' ? s.isActive && !s.groups.length
        : filter === 'blocked' ? !s.isActive
          : true;

const Status = ({ student }: { student: OverviewStudentDto }) =>
  !student.isActive ? <Badge tone="red">Bloklangan</Badge>
    : student.isStudying ? <Badge tone="green">O'qiyapti</Badge>
      : <Badge tone="amber">Ishlamayapti</Badge>;

type Tab = 'students' | 'teachers' | 'groups';

/** Super admin: bitta markazning tarkibi, faqat ko'rish uchun */
export function CenterOverview({ id }: { id: string }) {
  const { data, error } = useLoad<CenterOverviewDto>(`/dashboard/centers/${id}`);
  const [tab, setTab] = useState<Tab>('students');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');

  if (!data) return <Loading error={error} />;

  const students = data.studentRows.filter((s) => fits(s, filter) && matches(query, s.fullName, s.login, ...s.groups));
  const teachers = data.teacherRows.filter((t) => matches(query, t.fullName, t.login, ...t.groups));
  const tabs: [Tab, string][] = [
    ['students', `O'quvchilar (${data.studentRows.length})`],
    ['teachers', `O'qituvchilar (${data.teacherRows.length})`],
    ['groups', `Guruhlar (${data.groupRows.length})`],
  ];

  return (
    <>
      <div className="stats">
        <Stat
          label="O'quvchilar" value={data.students} icon="student" tone="blue"
          hint={data.withoutGroup ? `${data.withoutGroup} tasi guruhsiz` : 'Hammasi guruhda'}
        />
        <Stat label="O'qiyapti" value={data.studying} icon="activity" tone="green" hint="Oxirgi 30 kunda" />
        <Stat label="O'qituvchilar" value={data.teachers} icon="teacher" tone="violet" />
        <Stat label="Guruhlar" value={data.groups} icon="groups" tone="amber" />
      </div>
      <div className="tabs">
        {tabs.map(([value, label]) => (
          <button key={value} className={tab === value ? 'active' : ''} onClick={() => { setTab(value); setQuery(''); }}>{label}</button>
        ))}
      </div>
      <div className="card table-wrap">
        {tab !== 'groups' && (
          <div className="toolbar">
            <Search value={query} onChange={setQuery} placeholder="Ism, login yoki guruh…" />
            {tab === 'students' && <Select label="Holati" value={filter} onChange={setFilter} options={FILTERS} />}
            <span className="muted count">{tab === 'students' ? students.length : teachers.length} ta</span>
          </div>
        )}
        {tab === 'groups' && <GroupTable rows={data.groupRows} />}
        {tab === 'students' && (students.length === 0 ? <Empty title="O'quvchi topilmadi" /> : (
          <table>
            <thead><tr><th>O'quvchi</th><th>Guruh</th><th>Holat</th><th>Topshirgan</th><th>O'rtacha</th><th>So'nggi faollik</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td><Person name={s.fullName} sub={s.login} /></td>
                  <td>{s.groups.join(', ') || <span className="muted">guruhsiz</span>}</td>
                  <td><Status student={s} /></td>
                  <td>{s.submissions}</td>
                  <td><Percent value={s.averagePercent} /></td>
                  <td className="muted">{formatDate(s.lastActivityAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        {tab === 'teachers' && (teachers.length === 0 ? <Empty title="O'qituvchi topilmadi" /> : (
          <table>
            <thead><tr><th>O'qituvchi</th><th>Guruhlari</th><th>O'quvchilari</th><th>Holat</th></tr></thead>
            <tbody>
              {teachers.map((t) => (
                <tr key={t.id}>
                  <td><Person name={t.fullName} sub={t.login} /></td>
                  <td>{t.groups.join(', ') || <span className="muted">guruh yo'q</span>}</td>
                  <td>{t.students}</td>
                  <td>{t.isActive ? <Badge tone="green">Faol</Badge> : <Badge tone="red">Bloklangan</Badge>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </>
  );
}
