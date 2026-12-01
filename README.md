# TurkPrep (vaqtinchalik nom)

O'quv markazlari uchun turk tili imtihoniga tayyorlash tizimi.

| Papka | Nima |
|---|---|
| `apps/api` | NestJS 11, TypeORM 0.3, PostgreSQL |
| `apps/admin` | React web panel (super admin, markaz admini) |
| `apps/api/src/learning` | Testlar bazasi, guruhlar, vazifalar, topshirish va natijalar |
| `apps/mobile` | Expo ilova (o'quvchi, Android va iOS) |
| `packages/shared` | Umumiy TypeScript turlari |

## Ishga tushirish
Talab: Node 22+, PostgreSQL 17 dasturlari. Boshqa joyda o'rnatilgan bo'lsa `PG_BIN` ni bering.

    npm install
    npm run db:start      # faqat dev uchun alohida baza, 127.0.0.1:5439

`apps/api/.env.example` dan `apps/api/.env` yarating (`JWT_SECRET`, `CREDENTIALS_KEY` va `SUPER_ADMIN_PASSWORD` ni to'ldiring), keyin:

    npm run api:migrate
    npm run api:seed
    npm run api:dev       # http://localhost:3100
    npm run admin:dev     # http://localhost:5173  (alohida terminalda)

## Ish tartibi
1. Super admin: markaz qo'shadi, "Testlar bazasi"da o'qish testini yaratib, e'lon qiladi.
2. Markaz admini: o'quvchilarni qo'shadi (bittalab yoki Excel'dan), guruh ochadi, vazifa beradi.
3. O'quvchi: telefonda vazifani ishlaydi, ball serverda hisoblanadi.
4. Markaz admini: "Vazifalar va natijalar"da ball va savollar statistikasini ko'radi.

Hali yo'q: tinglash, yozish, gapirish, AI baholash.

## Yangi kompyuterda yoki papka ko'chirilgandan keyin
`node_modules` yoki `.devdb` ko'chmagan bo'lsa: `npm install` (ildizda va `apps/mobile` ichida), `npm run db:start`,
`npm run api:migrate`. Eski ma'lumotni tiklash uchun (bo'sh bazaga, migratsiyadan oldin):

    psql -h 127.0.0.1 -p 5439 -U postgres -d turkprep -f backup/turkprep-dev.sql

## Rollar va imtihon
| Rol | Nima qila oladi |
|---|---|
| Super admin | Markazlar, umumiy testlar bazasi |
| Markaz admini | Odamlar, parollar, guruhlar va o'qituvchi qila oladigan hamma narsa |
| O'qituvchi (web) | Faqat o'z guruhlari: vazifa va imtihon, guruh va o'quvchi sahifasi, oylik reyting, o'z testlari. Parollarni ko'rmaydi |
| O'quvchi (ilova) | Vazifa, imtihon, erkin mashq, natijalar, reyting |

- Imtihon: tugash vaqti shart; to'g'ri javoblar shu vaqtgacha yuborilmaydi. Imtihon uchun markazning o'z testi tavsiya etiladi (erkin mashqqa chiqmaydi).
- Oylik reyting: imtihon 50%, uy vazifasi 30%, bajarilganlik 20% (yo'q qism qolganlariga taqsimlanadi). Formula: `apps/api/src/learning/progress.ts`.
- Xodim nimani ko'rishi bitta joyda: `apps/api/src/learning/teaching.service.ts`.

## Telefonda sinash
1. Telefon va kompyuter bitta Wi-Fi tarmog'ida bo'lsin.
2. `apps/mobile/.env.example` dan `.env` yarating va kompyuter IP manzilini yozing (`ipconfig`).
3. `cd apps/mobile`, `npm install`, `npx expo start`, so'ng QR kodni Expo Go bilan skanerlang.

Windows xavfsizlik devori 3100-port uchun ruxsat so'rashi mumkin (faqat "Private network").

## Testlar

    npm run db:start
    npm run api:test      # faqat nomi _test bilan tugaydigan bazani tozalaydi

## Qoidalar
- Baza faqat migratsiya orqali o'zgaradi (`synchronize: false`). Test entity va migratsiya mosligini tekshiradi.
- Markaz har doim tokendagi foydalanuvchidan aniqlanadi, so'rovdan emas. Yangi endpointga ajratish testini yozing.
- Hamma endpoint yopiq; ochiq qilish uchun `@Public()`, rol cheklash uchun `@Roles()`.

## Parollar
Kirishda faqat bcrypt hash tekshiriladi. Markaz parolni ko'rib aytib bera olishi uchun AES-256-GCM bilan
shifrlangan nusxa ham saqlanadi. `CREDENTIALS_KEY` va baza birga o'g'irlansa, parollar ochiladi.
Super admin paroli nusxalanmaydi.

## Production'dan oldin
HTTPS, haqiqiy PostgreSQL (parol bilan), yangi sirlar, proxy ortida `trust proxy` (rate limit uchun),
web paneldagi tokenlarni httpOnly cookie'ga o'tkazishni ko'rib chiqish, zaxira nusxa, shaxsiy ma'lumotlar qonuni.
