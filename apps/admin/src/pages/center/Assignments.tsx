import { useState } from 'react';
import type { AssignmentDto, GroupDto, ResultRowDto, ResultsDto, TestSummaryDto } from '@turkprep/shared';
import { ask } from '../../dialogs';
import { api } from '../../api';
import { SpeakingReview } from './SpeakingReview';
import { EssayReview } from './EssayReview';
import { Icon } from '../../icons';
import { KindBadge, StateBadge } from './labels';
import { Badge, Empty, formatDate, Form, Loading, Modal, PageHead, matches, Percent, Person, run, Search, Select, Stat, useLoad } from '../../ui';

function Status({ row }: { row: ResultRowDto }) {
  if (row.needsReview) return <Badge tone="red">Tekshirilmagan</Badge>;
  if (row.status === 'done') return row.isLate ? <Badge tone="amber">Kech topshirdi</Badge> : <Badge tone="green">Topshirdi</Badge>;
  return row.status === 'started' ? <Badge tone="amber">Boshlagan</Badge> : <Badge>Boshlamagan</Badge>;
}

function Results({ id, onBack }: { id: string; onBack: () => void }) {
  const { data, error, reload } = useLoad<ResultsDto>(`/assignments/${id}/results`);
  const [checking, setChecking] = useState<ResultRowDto | null>(null);
  if (!data) return <Loading error={error} />;
  const { assignment, rows, questions } = data;
  const spoken = assignment.skill === 'konusma';
  const written = assignment.skill === 'yazma' || spoken;
  return (
    <>
      <PageHead title={assignment.testTitle} sub={`${assignment.groupName} · muddat: ${formatDate(assignment.dueAt)}`}>
        <button className="ghost" onClick={onBack}>Orqaga</button>
        <button className="ghost" onClick={() => void reload()}>Yangilash</button>
      </PageHead>
      <div className="stats">
        <Stat label="Topshirgan" value={`${assignment.submittedCount} / ${assignment.studentCount}`} />
        <Stat label="O'rtacha natija" value={assignment.averagePercent === null ? '—' : `${assignment.averagePercent}%`} />
        {written && <Stat label="Tekshirilmagan" value={assignment.pendingReview} />}
      </div>
      <div className="stack">
        <div className="card table-wrap">
          {rows.length === 0 ? <Empty title="Guruhda o'quvchi yo'q" /> : (
            <table>
              <thead><tr><th>O'quvchi</th><th>Holat</th><th>Ball</th><th>Natija</th><th>Topshirilgan</th>{written && <th />}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.studentId}>
                    <td><Person name={r.fullName} sub={r.login} href={`#/student/${r.studentId}`} /></td>
                    <td><Status row={r} /></td>
                    <td>{r.score === null ? '—' : `${r.score}/${r.total}`}</td>
                    <td><Percent value={r.score === null ? null : Math.round((r.score / r.total!) * 100)} /></td>
                    <td className="muted">{formatDate(r.submittedAt)}</td>
                    {written && (
                      <td>
                        {r.status === 'done' && (
                          <div className="row">
                            <button className={r.needsReview ? 'small' : 'ghost small'} onClick={() => setChecking(r)}>
                              {r.needsReview ? 'Tekshirish' : "Ko'rish"}
                            </button>
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {!written && <div className="card table-wrap">
          <div className="toolbar"><h3>Savollar bo'yicha: qaysi birida qiynalishyapti</h3></div>
          <table>
            <thead><tr><th>#</th><th>Savol</th><th>To'g'ri javoblar</th></tr></thead>
            <tbody>
              {questions.map((q, i) => (
                <tr key={i}><td>{i + 1}</td><td>{q.prompt}</td><td><Percent value={q.correctPercent} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>}
      </div>
      {checking && (
        <Modal title={checking.fullName} wide onClose={() => setChecking(null)}>
          {spoken
            ? <SpeakingReview assignmentId={id} studentId={checking.studentId} onSaved={() => { setChecking(null); void reload(); }} />
            : <EssayReview assignmentId={id} studentId={checking.studentId} onSaved={() => { setChecking(null); void reload(); }} />}
        </Modal>
      )}
    </>
  );
}

function NewAssignment({ onDone }: { onDone: () => void }) {
  const groups = useLoad<GroupDto[]>('/groups');
  const tests = useLoad<TestSummaryDto[]>('/library');
  const [kind, setKind] = useState<'homework' | 'exam'>('homework');
  const [testId, setTestId] = useState('');
  if (!groups.data || !tests.data) return <Loading error={groups.error || tests.error} />;
  if (!groups.data.length) return <p>Avval <a href="#/groups">guruh</a> kerak.</p>;
  if (!tests.data.length) return <p>Hozircha e'lon qilingan test yo'q.</p>;
  const own = tests.data.filter((t) => t.scope === 'center');
  const global = tests.data.filter((t) => t.scope === 'global').sort((x, y) => x.level.localeCompare(y.level) || x.title.localeCompare(y.title));
  const selected = tests.data.find((t) => t.id === (testId || (own[0] ?? global[0]).id))!;
  const option = (t: TestSummaryDto) => <option key={t.id} value={t.id}>{t.title.startsWith(`${t.level} `) ? t.title : `${t.level} · ${t.title}`} ({t.skill === 'konusma' ? 'Konuşma' : t.skill === 'yazma' ? 'yozma' : `${t.questionCount} savol`}, {t.durationMin} daq)</option>;
  const iso = (value: string) => (value ? new Date(value).toISOString() : null);
  return (
    <Form submit={kind === 'exam' ? 'Imtihonni belgilash' : 'Vazifa berish'} onSubmit={async (v) => {
      await api('POST', '/assignments', {
        kind, testId: selected.id, groupId: v.groupId, opensAt: iso(v.opensAt), dueAt: iso(v.dueAt),
      });
      onDone();
    }}>
      <label>
        <span>Turi</span>
        <select value={kind} onChange={(e) => setKind(e.target.value as 'homework' | 'exam')}>
          <option value="homework">Uy vazifasi</option>
          <option value="exam">Imtihon</option>
        </select>
      </label>
      <label>
        <span>Test</span>
        <select value={selected.id} onChange={(e) => setTestId(e.target.value)}>
          {own.length > 0 && <optgroup label="Markaz testlari">{own.map(option)}</optgroup>}
          <optgroup label="Umumiy baza">{global.map(option)}</optgroup>
        </select>
      </label>
      {kind === 'exam' && selected.scope === 'global' && (
        <p className="notice warn">Umumiy bazadagi testni o'quvchilar oldin mashq qilgan bo'lishi mumkin. Imtihon uchun "Testlar" bo'limida o'z testingizni yarating.</p>
      )}
      <label>
        <span>Guruh</span>
        <select name="groupId" required>
          {groups.data.map((g) => <option key={g.id} value={g.id}>{g.name} ({g.studentIds.length} o'quvchi)</option>)}
        </select>
      </label>
      <div className="two">
        <label><span>Ochilish vaqti (bo'sh = hozir)</span><input type="datetime-local" name="opensAt" /></label>
        <label>
          <span>{kind === 'exam' ? 'Yopilish vaqti (shart)' : 'Boshlash muddati (ixtiyoriy)'}</span>
          <input type="datetime-local" name="dueAt" required={kind === 'exam'} />
        </label>
      </div>
      {kind === 'exam' && <p className="muted">O'quvchi bir marta ishlaydi. To'g'ri javoblar yopilish vaqtigacha ko'rinmaydi; shu vaqtdan keyin boshlab bo'lmaydi.</p>}
    </Form>
  );
}

export function Assignments() {
  const { data, error, reload } = useLoad<AssignmentDto[]>('/assignments');
  const [adding, setAdding] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('');
  const [state, setState] = useState('');

  if (viewing) return <Results id={viewing} onBack={() => { setViewing(null); void reload(); }} />;

  const remove = (a: AssignmentDto) => run(async () => {
    if (!(await ask('Vazifa olib tashlansinmi?', `"${a.testTitle}" — ${a.groupName} guruhidan.`, "Olib tashlash"))) return;
    await api('DELETE', `/assignments/${a.id}`);
    await reload();
  });

  const shown = (data ?? []).filter(
    (a) => (!kind || a.kind === kind) && (!state || a.state === state) && matches(query, a.testTitle, a.groupName),
  );

  return (
    <>
      <PageHead title="Vazifa va imtihonlar" sub="Guruhga test bering va natijani kuzating">
        <button onClick={() => setAdding(true)}>+ Vazifa yoki imtihon</button>
      </PageHead>
      {!data ? <Loading error={error} /> : (
        <div className="card table-wrap">
          {data.length > 0 && (
            <div className="toolbar">
              <Search value={query} onChange={setQuery} placeholder="Test yoki guruh nomi…" />
              <Select label="Turi" value={kind} onChange={setKind} options={[['', 'Barcha turlar'], ['homework', 'Uy vazifasi'], ['exam', 'Imtihon']]} />
              <Select label="Holati" value={state} onChange={setState} options={[['', 'Barcha holatlar'], ['open', 'Ochiq'], ['scheduled', 'Rejalashtirilgan'], ['closed', 'Yopilgan']]} />
            </div>
          )}
          {data.length === 0 ? <Empty title="Hozircha vazifa yo'q">Guruhga birinchi testni bering.</Empty> : shown.length === 0 ? <Empty title="Hech narsa topilmadi" /> : (
            <table>
              <thead><tr><th>Test va guruh</th><th>Turi</th><th>Muddat</th><th>Topshirgan</th><th>O'rtacha</th><th /></tr></thead>
              <tbody>
                {shown.map((a) => (
                  <tr key={a.id}>
                    <td style={{ minWidth: 190 }}><b>{a.testTitle}</b><div className="muted">{a.groupName}</div></td>
                    <td><div className="stack tight"><KindBadge kind={a.kind} /><StateBadge state={a.state} /></div></td>
                    <td className="muted">{a.state === 'scheduled' && <>ochiladi: {formatDate(a.opensAt)}<br /></>}{formatDate(a.dueAt)}</td>
                    <td>{a.submittedCount} / {a.studentCount}{a.pendingReview > 0 && <div><Badge tone="red">{a.pendingReview} ta tekshirilmagan</Badge></div>}</td>
                    <td><Percent value={a.averagePercent} /></td>
                    <td>
                      <div className="row">
                        <button className="small" onClick={() => setViewing(a.id)}>Natijalar</button>
                        <button className="icon-btn" title="Vazifani olib tashlash" aria-label="Vazifani olib tashlash" onClick={() => remove(a)}><Icon name="trash" size={17} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      {adding && (
        <Modal title="Yangi vazifa yoki imtihon" onClose={() => setAdding(false)}>
          <NewAssignment onDone={() => { setAdding(false); void reload(); }} />
        </Modal>
      )}
    </>
  );
}
