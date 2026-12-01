import type { CenterDashboardDto } from '@turkprep/shared';
import { Badge, Empty, formatDate, Loading, PageHead, Percent, Stat, useLoad } from '../../ui';
import { GroupTable } from '../GroupTable';

const STEPS = [
  { href: '#/students', title: "1. O'quvchi qo'shing", text: "Bittalab yoki Excel'dan ko'chirib." },
  { href: '#/groups', title: '2. Guruh oching', text: "O'qituvchi va o'quvchilarni biriktiring." },
  { href: '#/assignments', title: '3. Vazifa bering', text: "Testni tanlang, natijani shu yerda ko'ring." },
];

export function CenterHome({ isTeacher }: { isTeacher: boolean }) {
  const { data, error } = useLoad<CenterDashboardDto>('/dashboard/center');
  return (
    <>
      <PageHead title="Bosh sahifa" sub={"\"O'qiyapti\" — faol va oxirgi 30 kunda kamida bitta test topshirgan o'quvchi"} />
      {!data ? <Loading error={error} /> : (
        <div className="stack">
          <div className="stats" style={{ marginBottom: 0 }}>
            <Stat label="O'quvchilar" value={data.students} />
            <Stat label="O'qiyapti (30 kun)" value={data.studying} />
            {!isTeacher && <Stat label="Guruhsiz" value={data.withoutGroup} />}
            {!isTeacher && <Stat label="O'qituvchilar" value={data.teachers} />}
            <Stat label="Guruhlar" value={data.groups} />
            <Stat label="Vazifalar" value={data.assignments} />
            <Stat label="Topshirilgan" value={data.submissions} />
            <Stat label="Tekshirilmagan yozma ish" value={data.pendingReview} />
            <Stat label="O'rtacha natija" value={data.averagePercent === null ? '—' : `${data.averagePercent}%`} />
          </div>
          {data.pendingReview > 0 && (
            <p className="notice warn">{data.pendingReview} ta yozma ish bahoni kutyapti. <a href="#/assignments">Tekshirishga o'tish</a></p>
          )}
          {/* Bu qadamlar markaz admini ishi */}
          {data.assignments === 0 && !isTeacher && (
            <div className="grid">
              {STEPS.map((s) => (
                <a key={s.href} href={s.href} className="card pad" style={{ textDecoration: 'none', color: 'inherit' }}>
                  <h3>{s.title}</h3>
                  <p className="muted">{s.text}</p>
                </a>
              ))}
            </div>
          )}
          <div className="card table-wrap">
            <div className="toolbar"><h3>{isTeacher ? 'Guruhlarim' : "Guruhlar bo'yicha"}</h3></div>
            <GroupTable rows={data.groupRows} link />
          </div>
          <div className="card table-wrap">
            <div className="toolbar"><h3>E'tibor kerak</h3></div>
            {data.attention.length === 0 ? <Empty title="Hammasi joyida">Orqada qolayotgan o'quvchi yo'q.</Empty> : (
              <table>
                <thead><tr><th>O'quvchi</th><th>Sababi</th><th /></tr></thead>
                <tbody>
                  {data.attention.map((s) => (
                    <tr key={s.studentId}>
                      <td><b>{s.fullName}</b></td>
                      <td><div className="row">{s.reasons.map((r) => <Badge key={r} tone="amber">{r}</Badge>)}</div></td>
                      <td><div className="row"><a className="button ghost small" href={`#/student/${s.studentId}`}>Ko'rish</a></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className="card table-wrap">
            <div className="toolbar"><h3>So'nggi natijalar</h3></div>
            {data.recent.length === 0 ? <Empty title="Hali natija yo'q">O'quvchilar test topshirgach shu yerda ko'rinadi.</Empty> : (
              <table>
                <thead><tr><th>O'quvchi</th><th>Test</th><th>Natija</th><th>Vaqt</th></tr></thead>
                <tbody>
                  {data.recent.map((r, i) => (
                    <tr key={i}>
                      <td><b>{r.studentName}</b></td>
                      <td>{r.testTitle}</td>
                      <td><div className="row"><span>{r.score}/{r.total}</span><Percent value={Math.round((r.score / r.total) * 100)} /></div></td>
                      <td className="muted">{formatDate(r.submittedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </>
  );
}
