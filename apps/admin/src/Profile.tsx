import type { GroupDto, MeDto } from '@turkprep/shared';
import { Avatar, Empty, Loading, PageHead, useLoad } from './ui';

const roles = {
  super_admin: 'Super admin',
  center_admin: 'Markaz admini',
  teacher: "O'qituvchi",
  student: "O'quvchi",
};

export function Profile({ me }: { me: MeDto }) {
  const isTeacher = me.role === 'teacher';
  const { data: groups, error } = useLoad<GroupDto[]>(isTeacher ? '/groups' : null);
  const studentCount = new Set(groups?.flatMap((group) => group.studentIds)).size;

  return (
    <>
      <PageHead title="Profilim" />
      <section className="card pad stack">
        <div className="row">
          <Avatar name={me.fullName} />
          <div>
            <h2>{me.fullName}</h2>
            <div className="muted">{roles[me.role]}{me.center && ` · ${me.center.name}`}</div>
          </div>
        </div>
        {me.center && (
          <div className="row">
            <a className="button ghost small" href="#/assignments">Vazifa va imtihonlar</a>
            <a className="button ghost small" href="#/tests">Testlar</a>
          </div>
        )}
      </section>
      {isTeacher && (
        <section className="card pad stack profile-groups">
          <h2>Guruhlarim</h2>
          {!groups ? <Loading error={error} /> : groups.length === 0 ? (
            <Empty title="Hozircha guruh yo'q">Biriktirilgan guruhlar shu yerda chiqadi.</Empty>
          ) : (
            <>
              <div className="muted">{groups.length} ta guruh · {studentCount} nafar o'quvchi</div>
              <ul className="stack">
                {groups.map((group) => (
                  <li key={group.id}><a href={`#/group/${group.id}`}>{group.name}</a> · {group.studentIds.length} nafar o'quvchi</li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </>
  );
}