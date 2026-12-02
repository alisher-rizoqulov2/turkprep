import { ReactNode, StrictMode, useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { MeDto, TokensDto } from '@turkprep/shared';
import { api, hasTokens, saveTokens, setSignedOutHandler } from './api';
import { Icon, IconName } from './icons';
import { Profile } from './Profile';
import { DialogHost } from './dialogs';
import { AdminHome } from './pages/admin/Home';
import { Centers } from './pages/admin/Centers';
import { Tests } from './pages/admin/Tests';
import { Assignments } from './pages/center/Assignments';
import { Groups } from './pages/center/Groups';
import { CenterHome } from './pages/center/Home';
import { GroupPage } from './pages/center/GroupPage';
import { Support } from './pages/center/Support';
import { Report } from './pages/center/Report';
import { StudentPage } from './pages/center/StudentPage';
import { TestsPage } from './pages/center/TestsPage';
import { People } from './pages/center/People';
import { Avatar, Field, Form } from './ui';
import '@fontsource-variable/inter';
import './styles.css';

interface Page {
  path: string;
  label: string;
  icon: IconName;
  render: () => ReactNode;
}

function pagesFor(me: MeDto): Page[] {
  if (me.role === 'super_admin') {
    return [
      { path: '', label: 'Bosh sahifa', icon: 'home', render: () => <AdminHome /> },
      { path: 'centers', label: "O'quv markazlari", icon: 'centers', render: () => <Centers /> },
      { path: 'tests', label: 'Testlar bazasi', icon: 'tests', render: () => <Tests /> },
    ];
  }
  const code = me.center!.code;
  const isAdmin = me.role === 'center_admin';
  const people: Page[] = isAdmin
    ? [
        { path: 'students', label: "O'quvchilar", icon: 'student', render: () => <People key="student" role="student" centerCode={code} /> },
        { path: 'support', label: 'Chatlar', icon: 'inbox', render: () => <Support /> },
        { path: 'teachers', label: "O'qituvchilar", icon: 'teacher', render: () => <People key="teacher" role="teacher" centerCode={code} /> },
      ]
    : [];
  return [
    { path: '', label: 'Bosh sahifa', icon: 'home', render: () => <CenterHome isTeacher={!isAdmin} /> },
    { path: 'groups', label: isAdmin ? 'Guruhlar' : 'Guruhlarim', icon: 'groups', render: () => <Groups isAdmin={isAdmin} /> },
    ...people,
    { path: 'assignments', label: 'Vazifa va imtihonlar', icon: 'assign', render: () => <Assignments /> },
    { path: 'report', label: 'Oylik reyting', icon: 'report', render: () => <Report /> },
    { path: 'tests', label: 'Testlar', icon: 'library', render: () => <TestsPage /> },
  ];
}

const currentPath = () => window.location.hash.replace(/^#\/?/, '');

function useHashPath() {
  const [path, setPath] = useState(currentPath);
  useEffect(() => {
    const update = () => setPath(currentPath());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  return path;
}

const Brand = () => (
  <div className="brand">
    <span className="logo">T</span> TurkPrep
  </div>
);

function ThemeToggle() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('turkprep-theme');
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });
  const label = theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim';

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('turkprep-theme', next);
  }

  return (
    <button type="button" className="icon-btn theme-toggle" onClick={toggle} aria-label={label} title={label}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}

function Shell({ me, onLogout }: { me: MeDto; onLogout: () => void }) {
  const path = useHashPath();
  const [menuOpen, setMenuOpen] = useState(() => !window.matchMedia('(max-width: 500px)').matches);
  const menuLabel = menuOpen ? 'Menyuni yopish' : 'Menyuni ochish';
  const pages: Page[] = [...pagesFor(me), { path: 'profile', label: 'Profilim', icon: 'teacher' as const, render: () => <Profile me={me} /> }];
  // "group/<id>" va "student/<id>" menyuda yo'q ichki sahifalar
  const [section, param] = path.split('/');
  const isStaff = me.role !== 'super_admin';
  const inner = isStaff && param
    ? section === 'group' ? { menu: 'groups', node: <GroupPage key={param} id={param} /> }
    : section === 'student' ? { menu: 'groups', node: <StudentPage key={param} id={param} /> }
    : null
    : null;
  const page = pages.find((p) => p.path === (inner?.menu ?? path)) ?? pages[0];
  // Telefonda menyu yonga suriladi: faol band ko'rinib tursin
  useEffect(() => {
    document.querySelector('.nav a.active')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [page.path]);
  return (
    <div className={menuOpen ? 'shell' : 'shell menu-closed'}>
      <aside className="side" id="panel-sidebar" hidden={!menuOpen}>
        <Brand />
        <nav className="nav">
          {pages.map((p) => (
            <a key={p.path} href={`#/${p.path}`} className={p === page ? 'active' : ''} aria-current={p === page ? 'page' : undefined}>
              <Icon name={p.icon} /> {p.label}
            </a>
          ))}
        </nav>
        <div className="me">
          <Avatar name={me.fullName} />
          <div className="who">
            <strong title={me.fullName}>{me.fullName}</strong>
            <small title={me.center?.name}>{me.center ? `${me.center.name}${me.role === 'teacher' ? " · O'qituvchi" : ''}` : 'Platforma egasi'}</small>
          </div>
          <button className="icon-btn" onClick={onLogout} title="Chiqish" aria-label="Chiqish"><Icon name="logout" /></button>
        </div>
      </aside>
      <main className="content">
        <button type="button" className="side-toggle" aria-label={menuLabel} title={menuLabel} aria-controls="panel-sidebar" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <Icon name="chevronRight" size={18} />
        </button>
        <div className="print-only print-head">
          <b>{me.center?.name ?? 'TurkPrep'}</b>
          <span>{new Date().toLocaleDateString('ru-RU')} · {me.fullName}</span>
        </div>
        {inner ? inner.node : page.render()}
      </main>
    </div>
  );
}

function App() {
  const [me, setMe] = useState<MeDto | null>(null);
  const [loading, setLoading] = useState(hasTokens);
  const [error, setError] = useState('');

  const loadMe = useCallback(async () => {
    setError('');
    try {
      setMe(await api<MeDto>('GET', '/auth/me'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => setMe(null));
    if (hasTokens()) void loadMe();
  }, [loadMe]);

  async function logout() {
    await api('POST', '/auth/logout').catch(() => {});
    saveTokens(null);
    window.location.hash = '';
    setMe(null);
    setError('');
  }

  if (loading) return <div className="auth plain"><div className="auth-form"><div><div className="loading">Yuklanmoqda…</div></div></div></div>;

  if (!me) {
    return (
      <div className="auth">
        <div className="auth-art">
          <Brand />
          <div className="letters" aria-hidden="true">
            {['ç', 'ğ', 'ı', 'ö', 'ş', 'ü'].map((l) => <span key={l} lang="tr">{l}</span>)}
          </div>
          <div>
            <h2>Turk tili imtihoniga tayyorlang</h2>
            <p>Guruhlar, vazifalar, imtihonlar va natijalar bir joyda. O'quvchilar telefon ilovasida ishlaydi.</p>
          </div>
        </div>
        <div className="auth-form">
          <div>
            <Brand />
            <div>
              <h1>Xush kelibsiz</h1>
              <p>Boshqaruv paneliga kirish</p>
            </div>
            {error && (
              <p className="error">
                {error} {hasTokens() && <button className="link" onClick={logout}>Chiqish</button>}
              </p>
            )}
            <Form submit="Kirish" onSubmit={async (v) => {
              saveTokens(null);
              saveTokens(await api<TokensDto>('POST', '/auth/login', { ...v, client: 'panel' }));
              await loadMe();
            }}>
              <Field label="Login" name="login" required autoComplete="username" />
              <Field label="Parol" name="password" type="password" required autoComplete="current-password" />
            </Form>
            <p className="muted" style={{ fontSize: 13 }}>O'quvchilar telefon ilovasi orqali kiradi.</p>
          </div>
        </div>
      </div>
    );
  }

  if (me.mustChangePassword) {
    return (
      <div className="auth plain">
        <div className="auth-form">
          <div className="card pad">
            <div>
              <h2>Parolni almashtiring</h2>
              <p>Bu parolni tizim ma'muri ko'ra oladi. Boshqa joyda ishlatadigan parolingizni qo'ymang.</p>
            </div>
            <Form submit="Saqlash" onSubmit={async (v) => {
              await api('POST', '/auth/change-password', v);
              await loadMe();
            }}>
              <Field label="Joriy parol" name="currentPassword" type="password" required />
              <Field label="Yangi parol" name="newPassword" type="password" required minLength={8} maxLength={72} autoComplete="new-password" />
            </Form>
            <button className="ghost" onClick={logout}>Chiqish</button>
          </div>
        </div>
      </div>
    );
  }

  return <Shell me={me} onLogout={logout} />;
}

createRoot(document.getElementById('root')!).render(<StrictMode><ThemeToggle /><App /><DialogHost /></StrictMode>);
