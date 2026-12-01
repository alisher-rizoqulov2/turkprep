import { useState } from 'react';
import type { AdminDashboardDto } from '@turkprep/shared';
import { Badge, Empty, Loading, PageHead, Select, Stat, useLoad } from '../../ui';
import { CenterOverview } from './CenterOverview';

export function AdminHome() {
  const { data, error } = useLoad<AdminDashboardDto>('/dashboard/admin');
  // '' = hamma markaz
  const [centerId, setCenterId] = useState('');
  const selected = data?.centerRows.find((c) => c.id === centerId);

  return (
    <>
      <PageHead
        title={selected ? selected.name : 'Bosh sahifa'}
        sub={"\"O'qiyapti\" — faol va oxirgi 30 kunda kamida bitta test topshirgan o'quvchi"}
      >
        {data && data.centerRows.length > 0 && (
          <Select
            label="O'quv markazi"
            value={centerId}
            onChange={setCenterId}
            options={[['', 'Hamma markazlar'], ...data.centerRows.map((c): [string, string] => [c.id, c.name])]}
          />
        )}
      </PageHead>
      {!data ? <Loading error={error} /> : selected ? <CenterOverview key={selected.id} id={selected.id} /> : (
        <>
          <div className="stats">
            <Stat label="O'quv markazlari" value={data.centers} />
            <Stat label="Faol markazlar" value={data.activeCenters} />
            <Stat label="Jami o'quvchilar" value={data.students} />
            <Stat label="O'qiyapti (30 kun)" value={data.studying} />
            <Stat label="O'qituvchilar" value={data.teachers} />
            <Stat label="E'lon qilingan testlar" value={data.publishedTests} />
            <Stat label="Topshirishlar" value={data.submissions} />
          </div>
          <div className="card table-wrap">
            <div className="toolbar"><h3>Markazlar bo'yicha</h3></div>
            {data.centerRows.length === 0 ? <Empty title="Hozircha markaz yo'q"><a href="#/centers">Markaz qo'shish</a></Empty> : (
              <table>
                <thead><tr><th>Markaz</th><th>Holat</th><th>O'quvchilar</th><th>O'qiyapti</th><th>O'qituvchilar</th><th>Guruhlar</th><th>Topshirishlar</th><th /></tr></thead>
                <tbody>
                  {data.centerRows.map((c) => (
                    <tr key={c.id}>
                      <td><b>{c.name}</b><div className="muted">{c.code}</div></td>
                      <td>{c.isOpen ? <Badge tone="green">Faol</Badge> : <Badge tone="red">Yopiq</Badge>}</td>
                      <td>{c.students}</td>
                      <td>{c.studying} / {c.students}</td>
                      <td>{c.teachers}</td>
                      <td>{c.groups}</td>
                      <td>{c.submissions}</td>
                      <td><div className="row"><button className="ghost small" onClick={() => setCenterId(c.id)}>Ko'rish</button></div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </>
  );
}
