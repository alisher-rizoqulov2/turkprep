// Serverda BIR MARTA ishga tushiriladi: yangi tasodifiy sirlar bilan apps/api/.env yaratadi.
//   node deploy/make-env.cjs
// Sirlar ekranga chiqarilmaydi. Mavjud .env ustidan yozilmaydi.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const target = path.resolve(__dirname, '..', 'apps', 'api', '.env');
if (fs.existsSync(target)) {
  console.error(`${target} allaqachon bor, tegilmadi.`);
  process.exit(1);
}
const content = `# Bu faylni hech kimga yubormang va repoga qo'shmang.
# DB_PAROL o'rniga baza foydalanuvchisining parolini yozing (maxsus belgilar URL-kodlangan bo'lsin).
DATABASE_URL=postgres://turkprep_app:DB_PAROL@127.0.0.1:5432/turkprep
JWT_SECRET=${crypto.randomBytes(48).toString('hex')}
# YO'QOTMANG: busiz panelda saqlangan parollarni ko'rib bo'lmaydi. Nusxasini bazadan alohida saqlang.
CREDENTIALS_KEY=${crypto.randomBytes(32).toString('hex')}
NODE_ENV=production
HOST=127.0.0.1
PORT=3100
TRUST_PROXY=1
# Panel va API bitta domenda, shuning uchun bo'sh
CORS_ORIGINS=
SUPER_ADMIN_LOGIN=superadmin
SUPER_ADMIN_PASSWORD=${crypto.randomBytes(15).toString('base64url')}
`;
fs.writeFileSync(target, content, { mode: 0o600 });
console.log(`Yaratildi: ${target}\nEndi DB_PAROL ni almashtiring. Super admin paroli shu fayl ichida.`);
