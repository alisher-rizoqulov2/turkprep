import 'reflect-metadata';
import dataSource from '../data-source';

/** Serverda (yig'ilgan kod bilan) bazani yangilash: node apps/api/dist/scripts/migrate.js */
async function main() {
  await dataSource.initialize();
  const applied = await dataSource.runMigrations({ transaction: 'all' });
  console.log(applied.length ? `Qo'llandi: ${applied.map((m) => m.name).join(', ')}` : 'Baza allaqachon yangi');
  await dataSource.destroy();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
