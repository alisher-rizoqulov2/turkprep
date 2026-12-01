// Faqat ishlab chiqish va test uchun alohida PostgreSQL (127.0.0.1:5439).
// Kompyuterdagi asosiy PostgreSQL'ga tegmaydi.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const bin = process.env.PG_BIN ?? 'C:/Program Files/PostgreSQL/17/bin';
const data = process.env.PG_DEV_DATA ?? resolve('.devdb');
const port = '5439';
const run = (tool, args, opts = {}) =>
  execFileSync(join(bin, tool), args, { stdio: 'inherit', ...opts });

if (process.argv[2] === 'stop') {
  run('pg_ctl', ['-D', data, 'stop']);
} else {
  if (!existsSync(join(data, 'PG_VERSION'))) {
    // trust: faqat 127.0.0.1 da tinglaydigan, faqat dev uchun baza
    run('initdb', ['-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8']);
  }
  run('pg_ctl', ['-D', data, '-l', join(tmpdir(), 'turkprep-devdb.log'), '-o', `-p ${port} -h 127.0.0.1`, '-w', 'start'], { stdio: 'ignore' });
  for (const db of ['turkprep', 'turkprep_test']) {
    try {
      run('createdb', ['-h', '127.0.0.1', '-p', port, '-U', 'postgres', db], { stdio: 'ignore' });
    } catch { /* baza allaqachon bor */ }
  }
  console.log(`Dev baza tayyor: 127.0.0.1:${port}`);
}
