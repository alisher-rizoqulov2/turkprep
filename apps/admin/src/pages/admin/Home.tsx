import { useState } from 'react';
import type { AdminDashboardDto } from '@turkprep/shared';
import { Badge, Empty, Loading, PageHead, Person, Select, Stat, useLoad } from '../../ui';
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
            <Stat label="O'quv markazlari" value={data.centers} icon="centers" tone="red" hint={`${data.activeCenters} tasi faol`} />
            <Stat
              label="O'quvchilar" value={data.students} icon="student" tone="blue"
              hint={`${data.studying} tasi o'qiyapti${data.students ? ` (${Math.round((data.studying / data.students) * 100)}%)` : ''}`}
            />
            <Stat label="O'qituvchilar" value={data.teachers} icon="teacher" tone="violet" hint="Faol akkauntlar" />
            <Stat label="Topshirishlar" value={data.submissions} icon="activity" tone="green" hint={`${data.publishedTests} ta test e'lon qilingan`} />
          </div>
          <div className="card table-wrap">
            <div className="toolbar"><h3>Markazlar bo'yicha</h3></div>
            {data.centerRows.length === 0 ? <Empty title="Hozircha markaz yo'q"><a href="#/centers">Markaz qo'shish</a></Empty> : (
              <table>
                <thead><tr><th>Markaz</th><th>O'quvchilar</th><th>O'qiyapti</th><th>O'qituvchilar</th><th>Guruhlar</th><th>Topshirishlar</th><th /></tr></thead>
                <tbody>
                  {data.centerRows.map((c) => (
                    <tr key={c.id}>
                      <td><Person name={c.name} sub={c.isOpen ? c.code : <Badge tone="red">Yopiq</Badge>} /></td>
                      <td>{c.students}</td>
                      <td>
                        <div className="row" style={{ flexWrap: 'nowrap' }}>
                          <div className="bar good" style={{ width: 70 }}><i style={{ width: `${c.students ? (c.studying / c.students) * 100 : 0}%` }} /></div>
                          <span>{c.studying}</span>
                        </div>
                      </td>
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
