import { useState } from 'react';
import type { TestDto, TestSummaryDto } from '@turkprep/shared';
import { ask } from '../../dialogs';
import { api } from '../../api';
import { Badge, Empty, Loading, matches, PageHead, run, Search, Select, useLoad } from '../../ui';
import { TestSections, type TestSection } from '../../TestSections';
import { TestEditor } from './TestEditor';
import { SKILL_LABEL } from '../../audio';

export function Tests({ center = false }: { center?: boolean }) {
  const { data, error, reload } = useLoad<TestSummaryDto[]>('/admin/tests');
  const [editing, setEditing] = useState<{ test: TestDto | null } | null>(null);
  const [section, setSection] = useState<TestSection>('');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const [status, setStatus] = useState('');

  if (editing) return <TestEditor test={editing.test} initialSkill={section || undefined} onClose={() => { setEditing(null); void reload(); }} />;

  const act = (method: string, path: string, question?: { title: string; text?: string; ok: string }) => run(async () => {
    if (question && !(await ask(question.title, question.text, question.ok))) return;
    await api(method, path);
    await reload();
  });

  const levels = [...new Set((data ?? []).map((t) => t.level))].sort();
  const shown = (data ?? [])
    .filter((t) => (!section || t.skill === section) && (!level || t.level === level) && (!status || (status === 'published') === t.isPublished) && matches(query, t.title))
    .sort((a, b) => Number(a.isPublished) - Number(b.isPublished) || a.level.localeCompare(b.level) || a.title.localeCompare(b.title));

  return (
    <>
      <PageHead
        title={center ? 'Markaz testlari' : 'Testlar bazasi'}
        sub={center ? "Faqat sizning markazingizga ko'rinadi. Erkin mashqqa chiqmaydi, shuning uchun imtihonga mos." : "E'lon qilingan testlar hamma markazga ko'rinadi"}
      >
        <button onClick={() => setEditing({ test: null })}>+ Yangi test</button>
      </PageHead>
      {data && <TestSections tests={data} section={section} onChange={setSection} />}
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
              <thead><tr><th>Test</th><th>Daraja</th><th>Holat</th><th /></tr></thead>
              <tbody>
                {shown.map((t) => (
                  <tr key={t.id}>
                    <td style={{ minWidth: 220 }}>
                      <b>{t.title}</b>
                      <div className="muted">
                        {SKILL_LABEL[t.skill]}{t.skill !== 'yazma' && t.skill !== 'konusma' && ` · ${t.questionCount} savol`} · {t.durationMin}&nbsp;daq
                        {t.assignmentCount > 0 && ` · ${t.assignmentCount} ta vazifada`}
                      </div>
                    </td>
                    <td><Badge>{t.level}</Badge></td>
                    <td>{t.isPublished ? <Badge tone="green">E'lon qilingan</Badge> : <Badge tone="amber">Qoralama</Badge>}</td>
                    <td>
                      <div className="row">
                        {t.canEdit && !t.isPublished && (
                          <>
                            <button className="ghost small" onClick={() => run(async () => setEditing({ test: await api<TestDto>('GET', `/admin/tests/${t.id}`) }))}>Tahrirlash</button>
                            <button className="small" onClick={() => act('POST', `/admin/tests/${t.id}/publish`, { title: "Test e'lon qilinsinmi?", text: center ? "Uni vazifa va imtihonga berish mumkin bo'ladi." : "Test hamma markazga ko'rinadi.", ok: "E'lon qilish" })}>E'lon qilish</button>
                          </>
                        )}
                        {t.canEdit && t.isPublished && t.assignmentCount === 0 && (
                          <button className="ghost small" onClick={() => act('POST', `/admin/tests/${t.id}/unpublish`)}>Qoralamaga</button>
                        )}
                        <button className="ghost small" onClick={() => act('POST', `/admin/tests/${t.id}/copy`)}>Nusxa</button>
                        {t.canEdit && t.assignmentCount === 0 && (
                          <button className="ghost small" onClick={() => act('DELETE', `/admin/tests/${t.id}`, { title: "Test butunlay o'chirilsinmi?", text: t.title, ok: "O'chirish" })}>O'chirish</button>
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
