import type { GroupRowDto } from '@turkprep/shared';
import { Empty, Percent } from '../ui';

/** Guruhlar bo'yicha holat. `link` bo'lsa guruh nomi uning sahifasiga olib boradi (faqat markaz xodimida). */
export function GroupTable({ rows, link = false }: { rows: GroupRowDto[]; link?: boolean }) {
  if (!rows.length) return <Empty title="Guruh yo'q">Guruh ochilgach shu yerda ko'rinadi.</Empty>;
  return (
    <table>
      <thead><tr><th>Guruh</th><th>O'qituvchi</th><th>O'quvchilar</th><th>O'qiyapti</th><th>Vazifalar</th><th>O'rtacha natija</th></tr></thead>
      <tbody>
        {rows.map((g) => (
          <tr key={g.id}>
            <td>{link ? <a href={`#/group/${g.id}`}><b>{g.name}</b></a> : <b>{g.name}</b>}</td>
            <td>{g.teacherName ?? <span className="muted">biriktirilmagan</span>}</td>
            <td>{g.students}</td>
            <td>{g.studying} / {g.students}</td>
            <td>{g.assignments}</td>
            <td><Percent value={g.averagePercent} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
