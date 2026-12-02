import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { notify } from './dialogs';
import { Icon, IconName } from './icons';

/** GET so'rovi: ma'lumot, xato va qayta yuklash */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    if (path === null) return;
    try {
      setData(await api<T>('GET', path));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [path]);
  // Yo'l o'zgarsa eski ma'lumot ko'rsatilib turmasin
  useEffect(() => { setData(null); void reload(); }, [reload]);
  return { data, error, reload };
}

/** Bir martalik amal (tugma): xatoni oyna bilan ko'rsatadi */
export async function run(action: () => Promise<unknown>): Promise<void> {
  try {
    await action();
  } catch (e) {
    await notify('Amal bajarilmadi', (e as Error).message);
  }
}

/** Forma yuborish: xatoni ko'rsatadi, ikki marta bosishni to'sadi */
export function Form(props: {
  submit: string;
  resetOnSuccess?: boolean;
  onSubmit: (values: Record<string, string>) => Promise<void>;
  children: ReactNode;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handle(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setBusy(true);
    setError('');
    try {
      await props.onSubmit(values);
      if (props.resetOnSuccess) form.reset();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handle}>
      {props.children}
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>{busy ? 'Kuting…' : props.submit}</button>
    </form>
  );
}

export function Field({ label, ...input }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label>
      <span>{label}</span>
      <input {...input} />
    </label>
  );
}

export const AccountFields = () => (
  <>
    <Field label="To'liq ism" name="fullName" required maxLength={120} placeholder="Ali Valiyev" />
    <div className="two">
      <Field label="Login (lotin harflari, raqam)" name="username" required pattern="[a-zA-Z0-9_\-]{3,32}" autoComplete="off" placeholder="ali" />
      <Field label="Parol (kamida 8 belgi)" name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" />
    </div>
  </>
);

export function Modal(props: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={props.wide ? 'wide' : ''} onCancel={(e) => { e.preventDefault(); props.onClose(); }}>
      <div className="modal-head">
        <h3>{props.title}</h3>
        <button type="button" className="ghost small" onClick={props.onClose}>Yopish</button>
      </div>
      <div className="modal-body">{props.children}</div>
    </dialog>
  );
}

export function PageHead(props: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="page-head">
      <div>
        <h1>{props.title}</h1>
        {props.sub && <p>{props.sub}</p>}
      </div>
      {props.children && <div className="row">{props.children}</div>}
    </div>
  );
}

export type Tone = 'red' | 'green' | 'blue' | 'violet' | 'amber';

export const Stat = (props: { label: string; value: ReactNode; hint?: ReactNode; icon?: IconName; tone?: Tone }) => (
  <div className="card stat">
    <div className="stat-top">
      <span>{props.label}</span>
      {props.icon && <i className={`chip ${props.tone ?? ''}`}><Icon name={props.icon} size={18} /></i>}
    </div>
    <b>{props.value}</b>
    {props.hint && <div className="hint">{props.hint}</div>}
  </div>
);

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');
/** Bir odamga har doim bir xil rang */
const toneOf = (name: string) => [...name].reduce((n, c) => n + c.charCodeAt(0), 0) % 5;

export const Avatar = ({ name }: { name: string }) => <span className={`avatar tone-${toneOf(name)}`} aria-hidden="true">{initials(name)}</span>;

/** Jadvaldagi odam: rasm o'rnida bosh harflar, ism va ostida login */
export const Person = ({ name, sub, href }: { name: string; sub?: ReactNode; href?: string }) => {
  const body = (
    <span className="person">
      <Avatar name={name} />
      <span><b>{name}</b>{sub && <small>{sub}</small>}</span>
    </span>
  );
  return href ? <a href={href}>{body}</a> : body;
};

export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => (
  <div className="empty">
    <i className="chip"><Icon name="inbox" size={22} /></i>
    <b>{title}</b>
    {children}
  </div>
);

export const Badge = ({ tone, children }: { tone?: 'green' | 'red' | 'amber'; children: ReactNode }) => (
  <span className={`badge ${tone ?? ''}`}>{children}</span>
);

export const Percent = ({ value }: { value: number | null }) =>
  value === null ? <span className="muted">—</span> : (
    <div className="row" style={{ flexWrap: 'nowrap' }}>
      <div className={`bar ${value >= 75 ? 'good' : value >= 50 ? 'mid' : ''}`} style={{ width: 90 }}><i style={{ width: `${value}%` }} /></div>
      <b>{value}%</b>
    </div>
  );

/** Yuklanish va xato holatlari */
export function Loading({ error }: { error: string }) {
  return error ? <p className="error">{error}</p> : <div className="loading">Yuklanmoqda…</div>;
}

export const formatDate = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

/** Parol faqat "Ko'rsatish" bosilganda serverdan olinadi */
export function PasswordCell({ url }: { url: string }) {
  const [value, setValue] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (value !== null) return setValue(null);
    setBusy(true);
    try {
      const { password } = await api<{ password: string | null }>('GET', url);
      setValue(password ?? "saqlanmagan, yangi parol qo'ying");
    } catch (e) {
      setValue((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="password">
      <code>{value ?? '••••••••'}</code>
      <button type="button" className="icon-btn" onClick={toggle} disabled={busy} title={value === null ? "Parolni ko'rsatish" : 'Yashirish'} aria-label={value === null ? "Parolni ko'rsatish" : 'Parolni yashirish'}>
        <Icon name={value === null ? 'eye' : 'eyeOff'} size={17} />
      </button>
    </span>
  );
}

/** Qidiruv: katta-kichik harf va apostrof turi (o' / oʻ / o’) farqlanmaydi */
const normalize = (text: string) => text.toLowerCase().replace(/[‘’ʻʼ]/g, "'").trim();
export const matches = (query: string, ...fields: (string | null | undefined)[]) =>
  normalize(fields.filter(Boolean).join(' ')).includes(normalize(query));

export const Search = (props: { value: string; onChange: (value: string) => void; placeholder: string }) => (
  <input type="search" className="search" aria-label={props.placeholder} placeholder={props.placeholder} value={props.value} onChange={(e) => props.onChange(e.target.value)} />
);

export function Select(props: { label: string; value: string; onChange: (value: string) => void; options: [string, string][] }) {
  return (
    <select className="filter" aria-label={props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      {props.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select>
  );
}

export const PrintButton = () => <button className="ghost" onClick={() => window.print()}>Chop etish / PDF</button>;
