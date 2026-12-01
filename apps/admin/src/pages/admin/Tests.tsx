import { useState } from 'react';
import type { TestDto, TestSummaryDto } from '@turkprep/shared';
import { api } from '../../api';
import { Badge, Empty, Loading, matches, PageHead, run, Search, Select, useLoad } from '../../ui';
import { TestEditor } from './TestEditor';
import { SKILL_LABEL } from '../../audio';

export function Tests({ center = false }: { center?: boolean }) {
  const { data, error, reload } = useLoad<TestSummaryDto[]>('/admin/tests');
  const [editing, setEditing] = useState<{ test: TestDto | null } | null>(null);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');

  if (editing) return <TestEditor test={editing.test} onClose={() => { setEditing(null); void reload(); }} />;

  const act = (method: string, path: string, question?: string) => run(async () => {
    if (question && !confirm(question)) return;
    await api(method, path);
    await reload();
  });

  const levels = [...new Set((data ?? []).map((t) => t.level))].sort();
  const shown = (data ?? [])
    .filter((t) => (!level || t.level === level) && (!status || (status === 'published') === t.isPublished) && matches(query, t.title))
    .sort((a, b) => Number(a.isPublished) - Number(b.isPublished) || a.level.localeCompare(b.level) || a.title.localeCompare(b.title));

  return (
    <>
      <PageHead
        title={center ? 'Markaz testlari' : 'Testlar bazasi'}
        sub={center ? "Faqat sizning markazingizga ko'rinadi. Erkin mashqqa chiqmaydi, shuning uchun imtihonga mos." : "E'lon qilingan testlar hamma markazga ko'rinadi"}
      >
        <button onClick={() => setEditing({ test: null })}>+ Yangi test</button>
      </PageHead>
      {!data ? <Loading error={error} /> : (
        <div className="card table-wrap">
          {data.length > 0 && (
            <div className="toolbar">
              <Search value={query} onChange={setQuery} placeholder="Test nomi…" />
              <Select label="Daraja" value={level} onChange={setLevel} options={[['', 'Barcha daraja'], ...levels.map((l): [string, string] => [l, l])]} />
              <Select label="Holati" value={status} onChange={setStatus} options={[['', 'Barcha holatlar'], ['published', "E'lon qilingan"], ['draft', 'Qoralama']]} />
              <span className="muted count">{shown.length} / {data.length}</span>
            </div>
          )}
          {data.length > 0 && shown.length === 0 ? <Empty title="Hech narsa topilmadi" /> : data.length === 0 ? <Empty title="Hozircha test yo'q">Birinchi testni yarating yoki umumiy bazadan nusxa oling.</Empty> : (
            <table>
              <thead><tr><th>Nomi</th><th>Daraja</th><th>Savol</th><th>Vaqt</th><th>Holat</th><th /></tr></thead>
              <tbody>
                {shown.map((t) => (
                  <tr key={t.id}>
                    <td><b>{t.title}</b>{t.skill !== 'okuma' && <> <Badge>{SKILL_LABEL[t.skill]}</Badge></>}{t.assignmentCount > 0 && <div className="muted">{t.assignmentCount} ta vazifada</div>}</td>
                    <td><Badge>{t.level}</Badge></td>
                    <td>{t.skill === 'yazma' ? '—' : t.questionCount}</td>
                    <td>{t.durationMin}&nbsp;daq</td>
                    <td>{t.isPublished ? <Badge tone="green">E'lon qilingan</Badge> : <Badge tone="amber">Qoralama</Badge>}</td>
                    <td>
                      <div className="row">
                        {t.canEdit && !t.isPublished && (
                          <>
                            <button className="ghost small" onClick={() => run(async () => setEditing({ test: await api<TestDto>('GET', `/admin/tests/${t.id}`) }))}>Tahrirlash</button>
                            <button className="small" onClick={() => act('POST', `/admin/tests/${t.id}/publish`, center ? "Testni vazifa va imtihonga berish mumkin bo'ladi. E'lon qilinsinmi?" : "Test hamma markazga ko'rinadi. E'lon qilinsinmi?")}>E'lon qilish</button>
                          </>
                        )}
                        {t.canEdit && t.isPublished && t.assignmentCount === 0 && (
                          <button className="ghost small" onClick={() => act('POST', `/admin/tests/${t.id}/unpublish`)}>Qoralamaga</button>
                        )}
                        <button className="ghost small" onClick={() => act('POST', `/admin/tests/${t.id}/copy`)}>Nusxa</button>
                        {t.canEdit && t.assignmentCount === 0 && (
                          <button className="ghost small" onClick={() => act('DELETE', `/admin/tests/${t.id}`, `"${t.title}" butunlay o'chirilsinmi?`)}>O'chirish</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </>
  );
}
