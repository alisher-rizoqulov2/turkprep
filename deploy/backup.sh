#!/usr/bin/env bash
# Kunlik zaxira. crontab (turkprep foydalanuvchisi):
#   30 2 * * * /opt/turkprep/deploy/backup.sh >> /var/backups/turkprep/backup.log 2>&1
# Papkani oldin yarating:  sudo install -d -o turkprep -m 700 /var/backups/turkprep
set -euo pipefail
umask 077

APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"
# Chaqiruvchining papkasiga bu foydalanuvchi kira olmasligi mumkin (find shunda xato beradi)
cd "$APP_DIR"
OUT="${BACKUP_DIR:-/var/backups/turkprep}"
KEEP_DAYS="${KEEP_DAYS:-14}"

DATABASE_URL="$(grep -m1 '^DATABASE_URL=' "$APP_DIR/apps/api/.env" | cut -d= -f2-)"
FILE="$OUT/turkprep-$(date +%F-%H%M).sql.gz"

pg_dump --no-owner --dbname="$DATABASE_URL" | gzip > "$FILE.tmp"
mv "$FILE.tmp" "$FILE"
find "$OUT" -name 'turkprep-*.sql.gz' -mtime +"$KEEP_DAYS" -delete
echo "$(date -Is) tayyor: $FILE"
# DIQQAT: zaxira shu serverda qoladi. Nusxasini boshqa joyga ham ko'chiring.
