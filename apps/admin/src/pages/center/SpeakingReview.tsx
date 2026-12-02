import { api } from '../../api';
import { Field, Form, Loading, useLoad } from '../../ui';

export function SpeakingReview({ assignmentId, studentId, onSaved }: { assignmentId: string; studentId: string; onSaved: () => void }) {
  const url = `/assignments/${assignmentId}/speaking/${studentId}`;
  const { data, error } = useLoad<{ prompt: string; audio: string; grade: number | null; feedback: string | null }>(url);
  if (!data) return <Loading error={error} />;

  return (
    <div className="stack">
      <div className="question" style={{ whiteSpace: 'pre-wrap' }}>{data.prompt}</div>
      <audio controls preload="none" src={`data:audio/mp4;base64,${data.audio}`} style={{ width: '100%' }} />
      <Form submit="Bahoni saqlash" onSubmit={async (values) => {
        await api('PUT', url, { grade: Number(values.grade), feedback: values.feedback });
        onSaved();
      }}>
        <Field label="Ball (0–100)" name="grade" type="number" min={0} max={100} step={1} required defaultValue={data.grade ?? ''} />
        <label>
          <span>Izoh (talaffuz, ravonlik, lug‘at va grammatika)</span>
          <textarea name="feedback" rows={4} maxLength={3000} defaultValue={data.feedback ?? ''} />
        </label>
      </Form>
    </div>
  );
}
