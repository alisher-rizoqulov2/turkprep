import { useState } from 'react';
import type { UserDto } from '@turkprep/shared';
import { api } from '../../api';

const MAX_ROWS = 100;
// Adashtiradigan belgilarsiz (0/O, 1/l/I)
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

const randomPassword = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(10)), (n) => ALPHABET[n % ALPHABET.length]).join('');

const TURKISH: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' };

function loginFrom(name: string): string {
  const base = name.toLowerCase()
    .replace(/[çğıöşü]/g, (c) => TURKISH[c])
    .replace(/['‘’ʻʼ`]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return base.length >= 3 ? base : `user_${base}`;
}

interface Row {
  fullName: string;
  username: string;
  password: string;
}

/** Excel'dan ko'chirilgan (tab) yoki CSV (; yoki ,) qatorlar. Login va parol bo'sh bo'lsa, tizim tuzadi. */
function parse(text: string): Row[] {
  const used = new Set<string>();
  return text.split(/\r?\n/).filter((line) => line.trim()).map((line) => {
    const separator = line.includes('\t') ? '\t' : line.includes(';') ? ';' : ',';
    const [fullName = '', login = '', password = ''] = line.split(separator).map((c) => c.trim());
    let username = login;
    if (!username) {
      const base = loginFrom(fullName);
      username = base;
      for (let n = 2; used.has(username); n++) username = `${base}${n}`;
    }
    used.add(username.toLowerCase());
    return { fullName, username, password: password || randomPassword() };
  });
}

export function ImportUsers(props: { role: 'student' | 'teacher'; centerCode: string; onDone: (count: number) => void }) {
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function preview() {
    const parsed = parse(text);
    if (!parsed.length) return setError('Avval ro\'yxatni joylang');
    if (parsed.length > MAX_ROWS) return setError(`Bir martada ko'pi bilan ${MAX_ROWS} qator`);
    const bad = parsed.findIndex((r) => !r.fullName || !/^[a-zA-Z0-9_-]{3,32}$/.test(r.username) || r.password.length < 8);
    if (bad >= 0) return setError(`${bad + 1}-qator: ism bo'sh, login noto'g'ri yoki parol 8 belgidan qisqa`);
    setError('');
    setRows(parsed);
  }

  async function submit() {
    setBusy(true);
    setError('');
    try {
      const created = await api<UserDto[]>('POST', '/users/import', { users: rows!.map((r) => ({ ...r, role: props.role })) });
      props.onDone(created.length);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      {!rows ? (
        <>
          <p className="muted" style={{ margin: 0 }}>
            Excel'da ustunlar: <b>Ism familiya</b>, <b>login</b>, <b>parol</b>. Kataklarni belgilab nusxalang va shu yerga joylang.
            Login va parol bo'sh qolsa, tizim o'zi tuzadi.
          </p>
          <textarea rows={8} aria-label="Ro'yxat" placeholder={'Ali Valiyev\nZarina Karimova'} value={text} onChange={(e) => setText(e.target.value)} />
          <label>
            <span>yoki CSV fayl tanlang</span>
            <input type="file" accept=".csv,.txt,text/csv" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(setText); }} />
          </label>
        </>
      ) : (
        <div className="card table-wrap">
          <table>
            <thead><tr><th>#</th><th>Ism</th><th>Login</th><th>Parol</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}><td>{i + 1}</td><td>{r.fullName}</td><td>{props.centerCode}.{r.username.toLowerCase()}</td><td><code>{r.password}</code></td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row end">
        {rows ? (
          <>
            <button className="ghost" onClick={() => { setRows(null); setError(''); }}>Orqaga</button>
            <button onClick={submit} disabled={busy}>{busy ? "Qo'shilmoqda…" : `${rows.length} tasini qo'shish`}</button>
          </>
        ) : (
          <button onClick={preview}>Ko'rib chiqish</button>
        )}
      </div>
    </div>
  );
}
