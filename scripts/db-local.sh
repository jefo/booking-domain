#!/usr/bin/env bash
# Локальный Postgres без Docker: тот же образ/версия схемы.
# Нужен, когда docker/podman недоступны. Не для production.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DATA="${PGDATA_DIR:-/tmp/opencode/booking-pgdata}"
PORT="${PGPORT:-55432}"
BIN="${PG_BIN:-/usr/lib/postgresql/17/bin}"

if [ ! -d "$DATA" ]; then
  mkdir -p "$DATA"
  "$BIN/initdb" -D "$DATA" -U booking --auth=trust --encoding=UTF8 --locale=C
fi

if ! "$BIN/pg_ctl" -D "$DATA" status >/dev/null 2>&1; then
  "$BIN/pg_ctl" -D "$DATA" -l "$DATA/server.log" \
    -o "-p $PORT -k /tmp/opencode -h 127.0.0.1" start
fi

"$BIN/psql" -h 127.0.0.1 -p "$PORT" -U booking -d postgres \
  -tAc "SELECT 1 FROM pg_database WHERE datname='booking'" | grep -q 1 \
  || "$BIN/createdb" -h 127.0.0.1 -p "$PORT" -U booking booking

if ! "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U booking -d booking \
  -tAc "SELECT to_regclass('public.appointments')" | grep -q appointments; then
  "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U booking -d booking \
    -v ON_ERROR_STOP=1 -f "$ROOT/migrations/0001_init.sql"
fi

echo "DATABASE_URL=postgres://booking@127.0.0.1:$PORT/booking"
