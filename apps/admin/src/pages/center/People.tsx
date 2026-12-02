import { useState } from 'react';
import type { GroupDto, UserDto } from '@turkprep/shared';
import { ask } from '../../dialogs';
import { api } from '../../api';
import { AccountFields, Badge, Empty, Field, Form, Loading, Modal, PageHead, PasswordCell, Person, run, useLoad } from '../../ui';
import { ImportUsers } from './ImportUsers';
import { Icon } from '../../icons';

const WORDS = {
  student: { title: "O'quvchilar", one: "o'quvchi" },
  teacher: { title: "O'qituvchilar", one: "o'qituvchi" },
};

type Dialog = { kind: 'create' | 'import' } | { kind: 'reset' | 'rename'; user: UserDto } | null;

export function People({ role, centerCode }: { role: 'student' | 'teacher'; centerCode: string }) {
  const users = useLoad<UserDto[]>(`/users?role=${role}`);
  const groups = useLoad<GroupDto[]>('/groups');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [version, setVersion] = useState(0);
  const words = WORDS[role];
  const close = () => setDialog(null);
  const open = (next: Dialog) => { setNotice(''); setDialog(next); };

  const done = (message: string) => {
    close();
    setNotice(message);
    setVersion((n) => n + 1);
    void users.reload();
  };

  const toggle = (u: UserDto) => run(async () => {
    if (u.isActive && !(await ask(`${u.fullName} bloklansinmi?`, 'U hamma qurilmadan chiqariladi.', 'Bloklash'))) return;
    await api('PATCH', `/users/${u.id}`, { isActive: !u.isActive });
    await users.reload();
  });

  const groupNames = (u: UserDto) =>
    (groups.data ?? [])
      .filter((g) => (role === 'student' ? g.studentIds.includes(u.id) : g.teacherId === u.id))
      .map((g) => g.name);

  const shown = users.data?.filter((u) => `${u.fullName} ${u.login} ${u.phone ?? ''}`.toLowerCase().includes(search.toLowerCase())) ?? [];

  return (
    <>
      <PageHead title={words.title} sub={`Loginlar "${centerCode}." bilan boshlanadi`}>
        <button className="ghost" onClick={() => open({ kind: 'import' })}>Excel'dan qo'shish</button>
        <button onClick={() => open({ kind: 'create' })}>+ {words.one[0].toUpperCase() + words.one.slice(1)} qo'shish</button>
      </PageHead>
      {notice && <p className="notice">{notice}</p>}
      {!users.data ? <Loading error={users.error} /> : (
        <div className="card">
          <div className="toolbar">
            <input placeholder="Ism yoki login bo'yicha qidirish…" aria-label="Qidirish" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="table-wrap">
            {shown.length === 0 ? <Empty title={users.data.length ? 'Hech narsa topilmadi' : `Hozircha ${words.one} yo'q`} /> : (
              <table>
                <thead><tr><th>Ism va login</th><th>Parol</th><th>Guruh</th><th>Holat</th><th /></tr></thead>
                <tbody>
                  {shown.map((u) => (
                    <tr key={u.id}>
                      <td>{u.phone && <div className="muted">{u.phone}</div>}<Person name={u.fullName} sub={u.login} href={role === 'student' ? `#/student/${u.id}` : undefined} /></td>
                      <td><PasswordCell key={version} url={`/users/${u.id}/password`} /></td>
                      <td>{groupNames(u).map((n) => <Badge key={n}>{n}</Badge>)}{groupNames(u).length === 0 && <span className="muted">—</span>}</td>
                      <td>{u.isActive ? <Badge tone="green">Faol</Badge> : <Badge tone="red">Bloklangan</Badge>}</td>
                      <td>
                        <div className="row">
                          <button className="icon-btn" title="Ismni o'zgartirish" aria-label="Ismni o'zgartirish" onClick={() => open({ kind: 'rename', user: u })}><Icon name="edit" size={17} /></button>
                          <button className="ghost small" onClick={() => open({ kind: 'reset', user: u })}>Yangi parol</button>
                          <button className="ghost small" onClick={() => toggle(u)}>{u.isActive ? 'Bloklash' : 'Ochish'}</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {dialog?.kind === 'create' && (
        <Modal title={`Yangi ${words.one}`} onClose={close}>
          <Form submit="Qo'shish" onSubmit={async (v) => {
            const created = await api<UserDto>('POST', '/users', { ...v, role });
            done(`Qo'shildi. Kirish uchun login: ${created.login}`);
          }}>
            <AccountFields />
            {role === 'student' && <Field label="Telefon raqami" name="phone" type="tel" placeholder="+998901234567" required maxLength={25} />}
          </Form>
        </Modal>
      )}
      {dialog?.kind === 'import' && (
        <Modal title="Excel'dan qo'shish" wide onClose={close}>
          <ImportUsers role={role} centerCode={centerCode} onDone={(count) => done(`${count} ta akkaunt qo'shildi. Parollarni ko'z belgisi orqali ko'rasiz.`)} />
        </Modal>
      )}
      {dialog?.kind === 'reset' && (
        <Modal title={`${dialog.user.login}: yangi parol`} onClose={close}>
          <Form submit="Parolni almashtirish" onSubmit={async (v) => {
            await api('POST', `/users/${dialog.user.id}/password`, { password: v.password });
            done(`${dialog.user.login} paroli almashtirildi. U hamma qurilmadan chiqarildi.`);
          }}>
            <Field label="Yangi parol" name="password" type="text" required minLength={8} maxLength={72} autoComplete="off" />
          </Form>
        </Modal>
      )}
      {dialog?.kind === 'rename' && (
        <Modal title="Ismni o'zgartirish" onClose={close}>
          <Form submit="Saqlash" onSubmit={async (v) => {
            await api('PATCH', `/users/${dialog.user.id}`, { fullName: v.fullName, ...(role === 'student' ? { phone: v.phone?.trim() || null } : {}) });
            done('Saqlandi.');
          }}>
            <Field label="To'liq ism" name="fullName" required maxLength={120} defaultValue={dialog.user.fullName} />
            {role === 'student' && <Field label="Telefon raqami" name="phone" type="tel" placeholder="+998901234567" defaultValue={dialog.user.phone ?? ''} maxLength={25} />}
          </Form>
        </Modal>
      )}
    </>
  );
}
