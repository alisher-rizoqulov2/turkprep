import { useState } from 'react';
import type { GroupDto, UserDto } from '@turkprep/shared';
import { ask } from '../../dialogs';
import { api } from '../../api';
import { Badge, Empty, Field, Form, Loading, Modal, PageHead, run, useLoad } from '../../ui';

function GroupForm(props: { group?: GroupDto; teachers: UserDto[]; onDone: () => void }) {
  const { group } = props;
  return (
    <Form submit={group ? 'Saqlash' : 'Guruh ochish'} onSubmit={async (v) => {
      const body = { name: v.name, teacherId: v.teacherId || null };
      await api(group ? 'PATCH' : 'POST', group ? `/groups/${group.id}` : '/groups', body);
      props.onDone();
    }}>
      <Field label="Guruh nomi" name="name" required maxLength={80} defaultValue={group?.name} placeholder="B1 kechki" />
      <label>
        <span>O'qituvchi</span>
        <select name="teacherId" defaultValue={group?.teacherId ?? ''}>
          <option value="">Biriktirilmagan</option>
          {props.teachers.filter((t) => t.isActive || t.id === group?.teacherId).map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
        </select>
      </label>
    </Form>
  );
}

function Members(props: { group: GroupDto; students: UserDto[]; onDone: () => void }) {
  const [selected, setSelected] = useState(() => new Set(props.group.studentIds));
  const [search, setSearch] = useState('');
  const shown = props.students.filter((s) => `${s.fullName} ${s.login}`.toLowerCase().includes(search.toLowerCase()));

  const toggle = (id: string) => setSelected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  return (
    <Form submit={`Saqlash (${selected.size} ta o'quvchi)`} onSubmit={async () => {
      await api('PUT', `/groups/${props.group.id}/students`, { studentIds: [...selected] });
      props.onDone();
    }}>
      <input placeholder="Qidirish…" aria-label="O'quvchi qidirish" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="checklist">
        {shown.length === 0 && <p className="muted">O'quvchi topilmadi</p>}
        {shown.map((s) => (
          <label className="check" key={s.id}>
            <input type="checkbox" checked={selected.has(s.id)} onChange={() => toggle(s.id)} />
            <span>{s.fullName} <span className="muted">· {s.login}</span></span>
          </label>
        ))}
      </div>
    </Form>
  );
}

type Dialog = { kind: 'create' } | { kind: 'edit' | 'members'; group: GroupDto } | null;

export function Groups({ isAdmin }: { isAdmin: boolean }) {
  const groups = useLoad<GroupDto[]>('/groups');
  // O'qituvchiga foydalanuvchilar ro'yxati (va parollar) berilmaydi
  const people = useLoad<UserDto[]>(isAdmin ? '/users' : null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const close = () => setDialog(null);
  const done = () => { close(); void groups.reload(); };
  const teachers = people.data?.filter((u) => u.role === 'teacher') ?? [];
  const students = people.data?.filter((u) => u.role === 'student') ?? [];

  const remove = (g: GroupDto) => run(async () => {
    if (!(await ask(`"${g.name}" guruhi o'chirilsinmi?`, "O'quvchi akkauntlari qoladi.", "O'chirish"))) return;
    await api('DELETE', `/groups/${g.id}`);
    await groups.reload();
  });

  return (
    <>
      <PageHead title={isAdmin ? 'Guruhlar' : 'Guruhlarim'} sub={isAdmin ? 'Vazifalar guruhga beriladi' : 'Sizga biriktirilgan guruhlar'}>
        {isAdmin && <button onClick={() => setDialog({ kind: 'create' })}>+ Guruh ochish</button>}
      </PageHead>
      {!groups.data || (isAdmin && !people.data) ? <Loading error={groups.error || people.error} /> : groups.data.length === 0 ? (
        <div className="card">
          <Empty title="Hozircha guruh yo'q">{isAdmin ? 'Birinchi guruhni oching.' : "Markaz admini sizga guruh biriktirgach shu yerda ko'rinadi."}</Empty>
        </div>
      ) : (
        <div className="grid">
          {groups.data.map((g) => (
            <div className="card pad stack" key={g.id}>
              <div className="row between">
                <h3>{g.name}</h3>
                <Badge>{g.studentIds.length} o'quvchi</Badge>
              </div>
              <div className="muted">O'qituvchi: {g.teacherName ?? 'biriktirilmagan'}</div>
              <div className="row">
                <a className="button small" href={`#/group/${g.id}`}>Guruhni ochish</a>
                {isAdmin && (
                  <>
                    <button className="ghost small" onClick={() => setDialog({ kind: 'members', group: g })}>Tarkib</button>
                    <button className="ghost small" onClick={() => setDialog({ kind: 'edit', group: g })}>Tahrirlash</button>
                    <button className="ghost small" onClick={() => remove(g)}>O'chirish</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {dialog?.kind === 'create' && (
        <Modal title="Yangi guruh" onClose={close}><GroupForm teachers={teachers} onDone={done} /></Modal>
      )}
      {dialog?.kind === 'edit' && (
        <Modal title="Guruhni tahrirlash" onClose={close}><GroupForm group={dialog.group} teachers={teachers} onDone={done} /></Modal>
      )}
      {dialog?.kind === 'members' && (
        <Modal title={`${dialog.group.name}: o'quvchilar`} onClose={close}>
          <Members group={dialog.group} students={students} onDone={done} />
        </Modal>
      )}
    </>
  );
}
