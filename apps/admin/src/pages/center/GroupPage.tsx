import { useState } from 'react';
import type { CellStatus, GroupOverviewDto } from '@turkprep/shared';
import { Badge, Empty, formatDate, Loading, matches, PageHead, Percent, PrintButton, Search, Select, Stat, useLoad } from '../../ui';
import { KindBadge, STATUS_LABEL } from './labels';

function Cell({ status, percent }: { status: CellStatus; percent: number | null }) {
  const text = percent !== null ? `${percent}%` : STATUS_LABEL[status];
  const tone = status === 'done' ? (percent! >= 60 ? 'green' : 'amber') : status === 'missed' ? 'red' : status === 'pending' ? undefined : 'amber';
  return <Badge tone={tone}>{text}{status === 'late' ? ' · kech' : ''}</Badge>;
}

export function GroupPage({ id }: { id: string }) {
  const { data, error, reload } = useLoad<GroupOverviewDto>(`/groups/${id}/overview`);
  const [view, setView] = useState<'students' | 'matrix'>('students');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  if (!data) return <Loading error={error} />;
  const { group, students, assignments } = data;
  const missed = students.filter((s) => s.missed > 0).length;
  const shown = students.filter(
    (s) => matches(query, s.fullName, s.login)
      && (!filter || (filter === 'missed' ? s.missed > 0 : s.averagePercent !== null && s.averagePercent < 60)),
  );
  return (
    <>
      <PageHead title={group.name} sub={`O'qituvchi: ${group.teacherName ?? 'biriktirilmagan'}`}>
        <a className="button ghost" href="#/groups">Orqaga</a>
        <button className="ghost" onClick={() => void reload()}>Yangilash</button>
        <PrintButton />
        <a className="button" href="#/assignments">Vazifa berish</a>
      </PageHead>
      <div className="stats">
        <Stat label="O'quvchilar" value={students.length} />
        <Stat label="Vazifa va imtihonlar" value={assignments.length} />
        <Stat label="Bajarmagani bor" value={missed} />
      </div>
      <div className="tabs" role="tablist">
        <button role="tab" aria-selected={view === 'students'} className={view === 'students' ? 'active' : ''} onClick={() => setView('students')}>O'quvchilar</button>
        <button role="tab" aria-selected={view === 'matrix'} className={view === 'matrix' ? 'active' : ''} onClick={() => setView('matrix')}>Kim nimani bajardi</button>
      </div>
      <div className="card table-wrap">
        {students.length > 0 && (
          <div className="toolbar">
            <Search value={query} onChange={setQuery} placeholder="O'quvchi ismi…" />
            <Select label="Saralash" value={filter} onChange={setFilter} options={[['', 'Hammasi'], ['missed', 'Bajarmagani borlar'], ['weak', "O'rtachasi 60% dan past"]]} />
          </div>
        )}
        {students.length === 0 ? <Empty title="Guruhda o'quvchi yo'q" /> : view === 'students' ? (
          <table>
            <thead><tr><th>O'quvchi</th><th>Bajargan</th><th>Bajarmagan</th><th>O'rtacha</th><th>Erkin mashq</th><th>Oxirgi faollik</th><th /></tr></thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td><b>{s.fullName}</b><div className="muted">{s.login}</div>{!s.isActive && <Badge tone="red">Bloklangan</Badge>}</td>
                  <td>{s.done} / {s.assigned}</td>
                  <td>{s.missed ? <Badge tone="red">{s.missed}</Badge> : <span className="muted">0</span>}</td>
                  <td><Percent value={s.averagePercent} /></td>
                  <td>{s.practiceCount} marta</td>
                  <td className="muted">{formatDate(s.lastActivityAt)}</td>
                  <td><div className="row"><a className="button ghost small" href={`#/student/${s.id}`}>Batafsil</a></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : assignments.length === 0 ? <Empty title="Hali vazifa berilmagan" /> : (
          <table className="matrix">
            <thead>
              <tr>
                <th>O'quvchi</th>
                {assignments.map((a) => (
                  <th key={a.id}><KindBadge kind={a.kind} /><div>{a.testTitle}</div></th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s.id}>
                  <td><a href={`#/student/${s.id}`}><b>{s.fullName}</b></a></td>
                  {assignments.map((a) => (
                    <td key={a.id}>{s.cells[a.id] ? <Cell {...s.cells[a.id]} /> : <span className="muted">—</span>}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
