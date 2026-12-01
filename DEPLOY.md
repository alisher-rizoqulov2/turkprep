# Serverga joylashtirish (Linux, Docker'siz)

Serverdagi boshqa loyihalarga tegmaydi: alohida baza, alohida foydalanuvchi, alohida Nginx bloki, ichki 3100-port.

```
Telefon / brauzer --HTTPS--> Nginx --> web panel (apps/admin/dist)
                                  \--> /api --> 127.0.0.1:3100 (API) --> PostgreSQL (turkprep bazasi)
```

## Kerak bo'ladi
- Linux server (masalan Ubuntu), `sudo` huquqi
- Node.js **22**, PostgreSQL **13+**, Nginx, certbot
- Domen yoki subdomen, server IP siga yo'naltirilgan
- 3100-port bo'sh bo'lishi (band bo'lsa `.env` da `PORT` va Nginx'dagi manzilni birga o'zgartiring)

Tekshirish: `node -v`, `psql --version`, `ss -ltnp | grep 3100`.
**Node boshqa versiyada bo'lsa, mavjud loyihalarni buzmaslik uchun tizim Node'ini yangilamang** (nvm yoki Docker haqida kelishing).

## 1. Foydalanuvchi va kod
```bash
sudo adduser --system --group --home /opt/turkprep turkprep
sudo -u turkprep git clone <REPO_MANZILI> /opt/turkprep
cd /opt/turkprep
```
`adduser` papkani yaratib qo'ygan bo'lsa va `clone` "bo'sh emas" desa, papka ichi bo'shligini tekshiring.
Yopiq repo uchun serverga **faqat o'qish huquqli deploy key** qo'shing.

## 2. Baza (PostgreSQL administratori)
`deploy/create-database.sql.example` dagi buyruqlar. Parolni serverda o'zingiz qo'ying.
Tekshiring: `turkprep_app` boshqa bazalardagi jadvallarni o'qiy olmasin.

## 3. Sirlar
```bash
sudo -u turkprep node deploy/make-env.cjs
sudo -u turkprep nano apps/api/.env     # DB_PAROL ni almashtiring
```
`apps/api/.env` nusxasini xavfsiz joyda saqlang. `CREDENTIALS_KEY` yo'qolsa, panelda saqlangan parollar ochilmaydi.

## 4. O'rnatish va yig'ish
```bash
sudo -u turkprep npm ci
sudo -u turkprep env VITE_API_URL=/api npm run build
cd apps/api
sudo -u turkprep npm run migrate:prod
sudo -u turkprep npm run seed:admin:prod
cd ../..
```
`VITE_API_URL=/api` ni unutmang, aks holda panel `localhost` ga ulanmoqchi bo'ladi.

## 5. Xizmat
```bash
sudo cp deploy/turkprep.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now turkprep
curl http://127.0.0.1:3100/health        # {"ok":true}
```
Xato bo'lsa: `sudo journalctl -u turkprep -n 50`. `node` boshqa yo'lda bo'lsa (`which node`), `ExecStart` ni moslang.

## 6. Nginx va HTTPS
```bash
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/turkprep
sudo nano /etc/nginx/sites-available/turkprep      # DOMEN
sudo ln -s /etc/nginx/sites-available/turkprep /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx       # nginx -t xato bersa reload QILMANG
sudo certbot --nginx -d DOMEN
```
Nginx `/opt/turkprep/apps/admin/dist` ni o'qiy olishi kerak. `https://DOMEN/api/health` -> `{"ok":true}`.
**HTTPS ishlamaguncha tizimga kirmang** (parollar ochiq uzatiladi).

## 7. Testlarni yuklash (bir marta)
```bash
sudo -u turkprep node scripts/import-tests.cjs            # qoralama bo'lib tushadi
```
Testlarni o'qituvchi tekshirgach, panelda e'lon qiling (hammasini birdan: `--publish`, faqat yangilariga ta'sir qiladi).

## 8. Zaxira
`deploy/backup.sh` boshidagi izohga qarang. **Zaxiradan tiklab ko'ring** (alohida sinov bazasiga):
`gunzip -c fayl.sql.gz | psql <sinov_bazasi>`

## Yangilash
```bash
cd /opt/turkprep
sudo -u turkprep ./deploy/backup.sh          # avval zaxira
sudo -u turkprep git pull --ff-only
sudo -u turkprep npm ci
sudo -u turkprep env VITE_API_URL=/api npm run build
(cd apps/api && sudo -u turkprep npm run migrate:prod)
sudo systemctl restart turkprep
```

## Mobil ilova (dasturchi kompyuterida)
`apps/mobile/eas.json` > `release` > `EXPO_PUBLIC_API_URL` ga `https://DOMEN/api` yozing, so'ng `apps/mobile` ichida:
`npx eas-cli@latest build --platform android --profile release`
Bu versiyada server manzili maydoni va shifrlanmagan (http) ulanish yo'q.

## Ochishdan oldin tekshirish
- [ ] 5432 va 3100 portlar internetdan yopiq
- [ ] HTTPS ishlaydi, `.env` huquqi 600
- [ ] Super admin bilan kirildi
- [ ] Zaxira olinadi va tiklab ko'rildi; nusxasi boshqa joyda ham bor
- [ ] Shaxsiy ma'lumotlar bo'yicha qonun talablari (server joylashuvi) tekshirildi
- [ ] Testlar o'qituvchi tekshiruvidan o'tgan
