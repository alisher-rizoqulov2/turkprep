import { ChangeEvent, useState } from 'react';
import { API_BASE, api } from './api';
import { Loading, useLoad } from './ui';

export const SKILL_LABEL = { okuma: "O'qish", dinleme: 'Tinglash' } as const;

const MAX_BYTES = 3 * 1024 * 1024;

/** Link imzolangan va vaqtinchalik, shuning uchun har ochilganda serverdan olinadi */
export function AudioPreview({ id }: { id: string }) {
  const { data, error } = useLoad<{ url: string }>(`/media/${id}/link`);
  return data
    ? <audio controls preload="none" src={API_BASE + data.url} style={{ width: '100%' }} />
    : <Loading error={error} />;
}

export function AudioField({ audioId, onChange }: { audioId?: string; onChange: (id: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_BYTES) return setError('Fayl 3 MB dan katta. Qisqaroq yoki siqilgan MP3 yuklang');
    const type = /\.(m4a|mp4)$/i.test(file.name) ? 'audio/mp4' : 'audio/mpeg';
    setBusy(true);
    setError('');
    try {
      onChange((await api<{ id: string }>('POST', '/media', new Blob([file], { type }))).id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fields">
      <label>
        <span>{audioId ? 'Audioni almashtirish' : 'Audio fayl'} (MP3 yoki M4A, 3 MB gacha)</span>
        <input type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" onChange={pick} disabled={busy} />
      </label>
      {busy && <span className="muted">Yuklanmoqda…</span>}
      {error && <p className="error" role="alert">{error}</p>}
      {audioId && <AudioPreview key={audioId} id={audioId} />}
    </div>
  );
}
