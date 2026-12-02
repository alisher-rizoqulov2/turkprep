import { useState } from 'react';
import type { TestDto, TestSummaryDto } from '@turkprep/shared';
import { TestSections, type TestSection } from '../../TestSections';
import { notify } from '../../dialogs';
import { api } from '../../api';
import { AudioPreview, SKILL_LABEL } from '../../audio';
import { Badge, Empty, Loading, matches, Modal, PageHead, run, Search, Select, useLoad } from '../../ui';

export function Library() {
  const { data, error } = useLoad<TestSummaryDto[]>('/library');
  const [test, setTest] = useState<TestDto | null>(null);
  const [section, setSection] = useState<TestSection>('');
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('');
  const global = (data ?? []).filter((t) => t.scope === 'global');
  const levels = [...new Set(global.map((t) => t.level))].sort();
  const shown = global
    .filter((t) => (!section || t.skill === section) && (!level || t.level === level) && matches(query, t.title))
    .sort((a, b) => a.level.localeCompare(b.level) || a.title.localeCompare(b.title));
  return (
    <>
      <PageHead title="Umumiy baza" sub="Hamma markazga ochiq testlar" />
      {data && <TestSections tests={global} section={section} onChange={setSection} />}
      {global.length > 0 && (
        <div className="card toolbar plain">
          <Search value={query} onChange={setQuery} placeholder="Test nomi…" />
          <Select label="Daraja" value={level} onChange={setLevel} options={[['', 'Barcha daraja'], ...levels.map((l): [string, string] => [l, l])]} />
          <span className="muted count">{shown.length} / {global.length}</span>
        </div>
      )}
      {!data ? <Loading error={error} /> : global.length === 0 ? (
        <div className="card"><Empty title="Hozircha test yo'q">Testlar e'lon qilingach shu yerda chiqadi.</Empty></div>
      ) : shown.length === 0 ? (
        <div className="card"><Empty title="Hech narsa topilmadi" /></div>
      ) : (
        <div className="grid">
          {shown.map((t) => (
            <div className="card pad stack" key={t.id}>
              <div className="row between"><Badge>{t.level}</Badge><span className="muted">{t.durationMin} daqiqa</span></div>
              <h3>{t.title}</h3>
              <div className="muted">{SKILL_LABEL[t.skill]}{t.skill !== 'yazma' && t.skill !== 'konusma' && ` · ${t.questionCount} savol`}</div>
              <div className="row">
                <button className="ghost small" onClick={() => run(async () => setTest(await api<TestDto>('GET', `/library/${t.id}`)))}>Ko'rib chiqish</button>
                <button className="ghost small" onClick={() => run(async () => { await api('POST', `/admin/tests/${t.id}/copy`); await notify('Nusxa olindi', '"Markaz testlari"ga qoralama sifatida qo\'shildi.'); })}>Nusxa olish</button>
              </div>
            </div>
          ))}
        </div>
      )}
      {test && (
        <Modal title={test.title} wide onClose={() => setTest(null)}>
          <div className="stack">
            {test.content.speaking && <div className="question" style={{ whiteSpace: 'pre-wrap' }}>{test.content.speaking.prompt}</div>}
            {test.content.writing && (
              <div className="question">
                <b>Yozma topshiriq (kamida {test.content.writing.minWords} so'z)</b>
                <p lang="tr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{test.content.writing.prompt}</p>
              </div>
            )}
            {test.content.passages.map((p, i) => (
              <div className="stack" key={i}>
                <h4>{p.title}</h4>
                {p.audioId && <AudioPreview id={p.audioId} />}
                <p lang="tr" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{p.text}</p>
                {p.questions.map((q, j) => (
                  <div className="question" key={j}>
                    <b>{j + 1}. {q.prompt}</b>
                    {q.options.map((o, k) => (
                      <div key={k}>{k === q.answer ? <Badge tone="green">✓ {o}</Badge> : <span>{o}</span>}</div>
                    ))}
                    {q.explanation && <small className="muted">Izoh: {q.explanation}</small>}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
