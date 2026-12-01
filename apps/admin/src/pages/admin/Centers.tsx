import { useState } from 'react';
import type { CenterDto, UserDto } from '@turkprep/shared';
import { api } from '../../api';
import { AccountFields, Badge, Empty, Field, Form, Loading, matches, Modal, PageHead, PasswordCell, run, Search, useLoad } from '../../ui';

const numberOrNull = (v: string) => (v === '' ? null : Number(v));

const SettingsFields = ({ center }: { center?: CenterDto }) => (
  <>
    <div className="two">
      <Field label="Amal qilish muddati (bo'sh = cheksiz)" name="expiresAt" type="date" defaultValue={center?.expiresAt ?? ''} />
      <Field label="O'quvchilar limiti (bo'sh = cheksiz)" name="studentLimit" type="number" min={0} defaultValue={center?.studentLimit ?? ''} />
      <Field label="Oylik AI tekshiruv limiti" name="aiMonthlyLimit" type="number" min={0} required defaultValue={center?.aiMonthlyLimit ?? 0} />
      <Field label="O'quvchi uchun qurilmalar soni" name="maxStudentDevices" type="number" min={1} max={10} required defaultValue={center?.maxStudentDevices ?? 1} />
    </div>
    <label className="check">
      <input type="checkbox" name="forcePasswordChange" defaultChecked={center?.forcePasswordChange} />
      <span>Birinchi kirishda parolni almashtirish shart</span>
    </label>
  </>
);

const settings = (v: Record<string, string>) => ({
  expiresAt: v.expiresAt || null,
  studentLimit: numberOrNull(v.studentLimit),
  aiMonthlyLimit: Number(v.aiMonthlyLimit),
  maxStudentDevices: Number(v.maxStudentDevices),
  forcePasswordChange: v.forcePasswordChange === 'on',
});

/** Markaz adminlarining login va parollari */
function Admins({ center }: { center: CenterDto }) {
  const base = `/centers/${center.id}/admins`;
  const { data, error, reload } = useLoad<UserDto[]>(base);
  const [adding, setAdding] = useState(false);
  const [resetting, setResetting] = useState<UserDto | null>(null);
  const [version, setVersion] = useState(0);

  if (!data) return <Loading error={error} />;
  return (
    <div className="stack">
      <div className="card table-wrap">
        <table>
          <thead><tr><th>Ism</th><th>Login</th><th>Parol</th><th /></tr></thead>
          <tbody>
            {data.map((a) => (
              <tr key={a.id}>
                <td>{a.fullName}</td>
                <td>{a.login}</td>
                <td><PasswordCell key={version} url={`${base}/${a.id}/password`} /></td>
                <td><div className="row"><button className="ghost small" onClick={() => { setResetting(a); setAdding(false); }}>Yangi parol</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {resetting && (
        <div key={resetting.id} className="stack">
          <h4>{resetting.login}: yangi parol</h4>
          <Form submit="Parolni almashtirish" onSubmit={async (v) => {
            await api('POST', `${base}/${resetting.id}/password`, { password: v.password });
            setResetting(null);
            setVersion((n) => n + 1);
          }}>
            <Field label="Yangi parol" name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" />
          </Form>
        </div>
      )}
      {adding ? (
        <div className="stack">
          <h4>Yangi admin</h4>
          <Form submit="Admin qo'shish" onSubmit={async (v) => {
            await api('POST', base, v);
            setAdding(false);
            await reload();
          }}>
            <AccountFields />
          </Form>
        </div>
      ) : (
        <div><button className="ghost" onClick={() => { setAdding(true); setResetting(null); }}>+ Admin qo'shish</button></div>
      )}
    </div>
  );
}

type Dialog = { kind: 'create' } | { kind: 'edit' | 'admins'; center: CenterDto } | null;

export function Centers() {
  const { data, error, reload } = useLoad<CenterDto[]>('/centers');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [query, setQuery] = useState('');
  const close = () => setDialog(null);

  const toggle = (c: CenterDto) => run(async () => {
    if (c.isActive && !confirm(`"${c.name}" bloklansinmi? Hamma foydalanuvchisi darhol chiqib ketadi.`)) return;
    await api('PATCH', `/centers/${c.id}`, { isActive: !c.isActive });
    await reload();
  });

  return (
    <>
      <PageHead title="O'quv markazlari" sub="Markazlar, limitlar va admin loginlari">
        <button onClick={() => setDialog({ kind: 'create' })}>+ Markaz qo'shish</button>
      </PageHead>
      {!data ? <Loading error={error} /> : (
        <div className="card table-wrap">
          {data.length > 0 && (
            <div className="toolbar"><Search value={query} onChange={setQuery} placeholder="Markaz nomi yoki kodi…" /></div>
          )}
          {data.length === 0 ? <Empty title="Hozircha markaz yo'q">Birinchi markazni qo'shing.</Empty> : (
            <table>
              <thead><tr><th>Nomi</th><th>Kod</th><th>O'quvchilar</th><th>Muddat</th><th>Holat</th><th /></tr></thead>
              <tbody>
                {data.filter((c) => matches(query, c.name, c.code)).map((c) => (
                  <tr key={c.id}>
                    <td><b>{c.name}</b></td>
                    <td>{c.code}</td>
                    <td>{c.studentCount} / {c.studentLimit ?? '∞'}</td>
                    <td>{c.expiresAt ?? 'cheksiz'}</td>
                    <td>{c.isActive ? <Badge tone="green">Faol</Badge> : <Badge tone="red">Bloklangan</Badge>}</td>
                    <td>
                      <div className="row">
                        <button className="ghost small" onClick={() => setDialog({ kind: 'admins', center: c })}>Loginlar</button>
                        <button className="ghost small" onClick={() => setDialog({ kind: 'edit', center: c })}>Sozlash</button>
                        <button className="ghost small" onClick={() => toggle(c)}>{c.isActive ? 'Bloklash' : 'Ochish'}</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {dialog?.kind === 'create' && (
        <Modal title="Yangi markaz" onClose={close}>
          <Form submit="Markaz qo'shish" onSubmit={async (v) => {
            await api('POST', '/centers', {
              name: v.name,
              code: v.code,
              ...settings(v),
              admin: { fullName: v.fullName, username: v.username, password: v.password },
            });
            close();
            await reload();
          }}>
            <Field label="Markaz nomi" name="name" required maxLength={120} />
            <Field label="Markaz kodi (loginlar shu bilan boshlanadi)" name="code" required pattern="[a-z0-9]{2,20}" placeholder="salimov" />
            <SettingsFields />
            <h4>Markaz admini</h4>
            <AccountFields />
          </Form>
        </Modal>
      )}
      {dialog?.kind === 'edit' && (
        <Modal title={`${dialog.center.name}: sozlamalar`} onClose={close}>
          <Form submit="Saqlash" onSubmit={async (v) => {
            await api('PATCH', `/centers/${dialog.center.id}`, { name: v.name, ...settings(v) });
            close();
            await reload();
          }}>
            <Field label="Nomi" name="name" required defaultValue={dialog.center.name} />
            <SettingsFields center={dialog.center} />
          </Form>
        </Modal>
      )}
      {dialog?.kind === 'admins' && (
        <Modal title={`${dialog.center.name}: admin loginlari`} wide onClose={close}>
          <Admins center={dialog.center} />
        </Modal>
      )}
    </>
  );
}
