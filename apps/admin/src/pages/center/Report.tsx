import { useState } from 'react';
import type { GroupDto, MonthlyReportDto } from '@turkprep/shared';
import { Empty, Loading, matches, PageHead, Percent, PrintButton, Search, Stat, useLoad } from '../../ui';

const currentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const MEDALS = ['🥇', '🥈', '🥉'];
const show = (v: number | null) => (v === null ? '' : String(v));

function downloadCsv(report: MonthlyReportDto) {
  const header = ["O'rin", "O'quvchi", 'Guruh', 'Imtihon %', 'Uy vazifasi %', 'Bajarilganlik %', 'Bajargan', 'Jami', 'Erkin mashq', 'Reyting'];
  const rows = report.rows.map((r) => [
    show(r.rank), r.fullName, r.groups.join(', '), show(r.examAverage), show(r.homeworkAverage), show(r.completion),
    String(r.done), String(r.counted), String(r.practiceCount), show(r.rating),
  ]);
  // =,+,-,@ bilan boshlangan matn Excel'da formula sifatida bajarilmasin
  const cell = (v: string) => `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;
  const csv = '﻿' + [header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  link.download = `reyting-${report.month}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function Report() {
  const [month, setMonth] = useState(currentMonth);
  const [groupId, setGroupId] = useState('');
  const [query, setQuery] = useState('');
  const groups = useLoad<GroupDto[]>('/groups');
  const { data, error } = useLoad<MonthlyReportDto>(`/reports/monthly?month=${month}${groupId ? `&groupId=${groupId}` : ''}`);
  return (
    <>
      <PageHead title="Oylik reyting" sub="Kim yaxshi ishlayapti va kimga yordam kerak">
        <PrintButton />
        <button className="ghost" disabled={!data?.rows.length} onClick={() => data && downloadCsv(data)}>Excel uchun yuklab olish (CSV)</button>
      </PageHead>
      <div className="card pad two no-print" style={{ marginBottom: 16 }}>
        <label><span>Oy</span><input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></label>
        <label>
          <span>Guruh</span>
          <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
            <option value="">Barcha guruhlar</option>
            {groups.data?.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </label>
      </div>
      {!data ? <Loading error={error} /> : (
        <>
          <p className="print-only"><b>Oy:</b> {data.month}{groupId ? ` · Guruh: ${groups.data?.find((g) => g.id === groupId)?.name ?? ''}` : ' · Barcha guruhlar'}</p>
          <div className="stats">
            <Stat label="Shu oydagi imtihonlar" value={data.exams} />
            <Stat label="Shu oydagi vazifalar" value={data.homeworks} />
          </div>
          <div className="card table-wrap">
            {data.rows.length > 0 && <div className="toolbar"><Search value={query} onChange={setQuery} placeholder="O'quvchi ismi…" /></div>}
            {data.rows.length === 0 ? <Empty title="O'quvchi yo'q">Guruhga o'quvchi qo'shing.</Empty> : (
              <table>
                <thead><tr><th>O'rin</th><th>O'quvchi</th><th>Imtihon</th><th>Uy vazifasi</th><th>Bajarilganlik</th><th>Mashq</th><th>Reyting</th></tr></thead>
                <tbody>
                  {data.rows.filter((r) => matches(query, r.fullName, ...r.groups)).map((r) => (
                    <tr key={r.studentId}>
                      <td><b>{r.rank === null ? '—' : (r.rating ? MEDALS[r.rank - 1] : undefined) ?? r.rank}</b></td>
                      <td><a href={`#/student/${r.studentId}`}><b>{r.fullName}</b></a><div className="muted">{r.groups.join(', ')}</div></td>
                      <td>{r.examAverage === null ? <span className="muted">—</span> : `${r.examAverage}%`}</td>
                      <td>{r.homeworkAverage === null ? <span className="muted">—</span> : `${r.homeworkAverage}%`}</td>
                      <td>{r.done} / {r.counted}{r.completion !== null && <div className="muted">{r.completion}%</div>}</td>
                      <td>{r.practiceCount}</td>
                      <td><Percent value={r.rating} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="muted">
            <b>Reyting qanday hisoblanadi:</b> imtihon 50%, uy vazifasi natijasi 30%, bajarilganlik 20%. Qaysi qism bo'lmasa, qolganlari
            orasida taqsimlanadi. Yopilgan va topshirilmagan imtihon 0 ball. Hali ochiq turgan ishlar hisoblanmaydi. Erkin mashq reytingga
            qo'shilmaydi. Vazifa muddati (bo'lmasa berilgan kuni) qaysi oyga tushsa, o'sha oyga yoziladi.
          </p>
        </>
      )}
    </>
  );
}
