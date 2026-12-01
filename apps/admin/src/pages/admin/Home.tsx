import type { AdminDashboardDto } from '@turkprep/shared';
import { Loading, PageHead, Stat, useLoad } from '../../ui';

export function AdminHome() {
  const { data, error } = useLoad<AdminDashboardDto>('/dashboard/admin');
  return (
    <>
      <PageHead title="Bosh sahifa" sub="Platformaning umumiy holati" />
      {!data ? <Loading error={error} /> : (
        <>
          <div className="stats">
            <Stat label="O'quv markazlari" value={data.centers} />
            <Stat label="Faol markazlar" value={data.activeCenters} />
            <Stat label="O'quvchilar" value={data.students} />
            <Stat label="O'qituvchilar" value={data.teachers} />
            <Stat label="E'lon qilingan testlar" value={data.publishedTests} />
            <Stat label="Topshirilgan testlar" value={data.submissions} />
          </div>
          <div className="grid">
            <a href="#/centers" className="card pad" style={{ textDecoration: 'none', color: 'inherit' }}>
              <h3>O'quv markazlari →</h3>
              <p className="muted">Markaz qo'shish, muddat va limit, admin loginlari.</p>
            </a>
            <a href="#/tests" className="card pad" style={{ textDecoration: 'none', color: 'inherit' }}>
              <h3>Testlar bazasi →</h3>
              <p className="muted">O'qish testlarini yaratish va e'lon qilish.</p>
            </a>
          </div>
        </>
      )}
    </>
  );
}
