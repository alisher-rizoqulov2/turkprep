import { useState } from 'react';
import type { StudentProfileDto } from '@turkprep/shared';
import { Badge, Empty, formatDate, Loading, PageHead, Percent, PrintButton, Select, Stat, useLoad } from '../../ui';
import { KindBadge, STATUS_LABEL } from './labels';

export function StudentPage({ id }: { id: string }) {
  const { data, error } = useLoad<StudentProfileDto>(`/students/${id}/profile`);
  const [kind, setKind] = useState('');
  if (!data) return <Loading error={error} />;
  const items = data.items.filter((item) => !kind || item.kind === kind);
  return (
    <>
      <PageHead title={data.fullName} sub={`${data.login} · ${data.groups.join(', ') || 'guruhsiz'}`}>
        <button className="ghost" onClick={() => window.history.back()}>Orqaga</button>
        <PrintButton />
      </PageHead>
      <div className="stats">
        <Stat label="O'rtacha natija" value={data.averagePercent === null ? '—' : `${data.averagePercent}%`} />
        <Stat label="Bajargan vazifa" value={data.done} />
        <Stat label="Bajarmagan" value={data.missed} />
        <Stat label="Erkin mashq" value={data.practiceCount} />
        <Stat label="Ketma-ket kun" value={data.streakDays} />
        <Stat label="Oxirgi faollik" value={<small>{formatDate(data.lastActivityAt)}</small>} />
      </div>
      <div className="stack">
        <div className="card table-wrap">
          <div className="toolbar between">
            <h3>Barcha ishlari</h3>
            <Select label="Turi" value={kind} onChange={setKind} options={[['', 'Hammasi'], ['exam', 'Imtihonlar'], ['homework', 'Uy vazifalari'], ['practice', 'Erkin mashq']]} />
          </div>
          {data.items.length === 0 ? <Empty title="Hali hech narsa yo'q" /> : (
            <table>
              <thead><tr><th>Test</th><th>Turi</th><th>Holat</th><th>Ball</th><th>Natija</th><th>Sana</th></tr></thead>
              <tbody>
                {items.map((item, i) => (
                  <tr key={i}>
                    <td><b>{item.title}</b></td>
                    <td><KindBadge kind={item.kind} /></td>
                    <td>
                      <Badge tone={item.status === 'done' ? 'green' : item.status === 'missed' ? 'red' : 'amber'}>
                        {item.status === 'late' ? 'Kech topshirgan' : STATUS_LABEL[item.status]}
                      </Badge>
                    </td>
                    <td>{item.score === null ? '—' : `${item.score}/${item.total}`}</td>
                    <td><Percent value={item.score === null ? null : Math.round((item.score / item.total!) * 100)} /></td>
                    <td className="muted">{formatDate(item.date)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="card table-wrap">
          <div className="toolbar"><h3>So'nggi xatolari: nimani tushuntirish kerak</h3></div>
          {data.mistakes.length === 0 ? <Empty title="Xato topilmadi" /> : (
            <table>
              <thead><tr><th>Savol</th><th>O'quvchi javobi</th><th>To'g'ri javob</th></tr></thead>
              <tbody>
                {data.mistakes.map((m, i) => (
                  <tr key={i}>
                    <td><b lang="tr">{m.prompt}</b><div className="muted">{m.testTitle}</div></td>
                    <td lang="tr">{m.chosen === null ? <span className="muted">javob bermagan</span> : <Badge tone="red">{m.chosen}</Badge>}</td>
                    <td lang="tr"><Badge tone="green">{m.correct}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  );
}
