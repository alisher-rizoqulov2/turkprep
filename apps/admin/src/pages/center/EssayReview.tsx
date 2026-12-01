import type { EssayDto } from '@turkprep/shared';
import { api } from '../../api';
import { Badge, Field, formatDate, Form, Loading, useLoad } from '../../ui';

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;

/** Bitta yozma ishni o'qish va baholash */
export function EssayReview({ assignmentId, studentId, onSaved }: { assignmentId: string; studentId: string; onSaved: () => void }) {
  const url = `/assignments/${assignmentId}/essays/${studentId}`;
  const { data, error } = useLoad<EssayDto>(url);
  if (!data) return <Loading error={error} />;
  const words = wordCount(data.text);

  return (
    <div className="stack">
      <div>
        <small className="muted">Topshiriq</small>
        <p style={{ margin: '4px 0 0', whiteSpace: 'pre-wrap' }}>{data.prompt}</p>
      </div>
      <div className="row">
        <Badge tone={words >= data.minWords ? 'green' : 'amber'}>{words} so'z (kamida {data.minWords})</Badge>
        {data.isLate && <Badge tone="amber">Kech topshirdi</Badge>}
        <span className="muted">{formatDate(data.submittedAt)}</span>
      </div>
      <div className="question" lang="tr" style={{ whiteSpace: 'pre-wrap' }}>
        {data.text || <span className="muted">Matn yozilmagan</span>}
      </div>
      <Form submit={data.grade === null ? 'Bahoni saqlash' : "Bahoni o'zgartirish"} onSubmit={async (v) => {
        await api('PUT', url, { grade: Number(v.grade), feedback: v.feedback });
        onSaved();
      }}>
        <Field label="Ball (0–100)" name="grade" type="number" min={0} max={100} step={1} required defaultValue={data.grade ?? ''} />
        <label>
          <span>Izoh (o'quvchi ko'radi, ixtiyoriy)</span>
          <textarea name="feedback" rows={4} maxLength={3000} defaultValue={data.feedback ?? ''} />
        </label>
      </Form>
    </div>
  );
}
