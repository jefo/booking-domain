---
title: "Postgres"
description: "Поднять базу"
---

## Поднять базу

```bash
docker compose up -d --wait
```

Что делает compose:

- поднимает `postgres:17-alpine`;
- создаёт пользователя и базу `booking`;
- монтирует `migrations/` в `/docker-entrypoint-initdb.d`;
- применяет `0001_init.sql` при первом старте пустого тома;
- ждёт `pg_isready` перед выходом.

Без Docker:

```bash
./scripts/db-local.sh
# DATABASE_URL=postgres://booking@127.0.0.1:55432/booking
```

## Подключить

```ts
import { postgres } from "booking-domain/postgres";

const booking = createBooking({
  appointmentBook: postgres(process.env.DATABASE_URL!),
  timezone: "Europe/Moscow",
  resources: [{ id: "master-1", hours: { mon: [["09:00", "17:00"]] } }],
});
```

`postgres(connectionString)` использует `Bun.SQL`. На Node передайте драйвер:

```ts
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const appointmentBook = postgres({
  unsafe: async (query, params) => {
    const result = await pool.query(query, params);
    return result.rows;
  },
});
```

## Схема

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE appointments (
  id              text PRIMARY KEY,
  resource_id     text NOT NULL,
  client_id       text NOT NULL,
  starts_at       timestamptz NOT NULL,
  ends_at         timestamptz NOT NULL,
  status          text NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN ('confirmed', 'cancelled')),
  request_id text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT appointments_request_unique
    UNIQUE (resource_id, request_id),

  CONSTRAINT appointments_no_overlap
    EXCLUDE USING gist (
      resource_id WITH =,
      tstzrange(starts_at, ends_at, '[)') WITH &&
    )
    WHERE (status = 'confirmed')
);
```

`btree_gist` нужен, чтобы совместить равенство по `resource_id` и пересечение
по диапазону в одном индексе.

## Проверка

```bash
DATABASE_URL=... bun test ./tests
DATABASE_URL=... bun run check:integration
```

Ожидаемо: `41 pass`, `0 fail` и `8/8 passed`.

## Роли и права

Приложению не нужен суперпользователь. Достаточно прав на `SELECT`, `INSERT`,
`UPDATE` в таблице `appointments`. `CREATE EXTENSION` делается один раз при
миграции отдельной ролью.

## Обслуживание

- Бэкапы и PITR — стандартными средствами Postgres.
- Индекс `(resource_id, starts_at) WHERE status = 'confirmed'` уже создан.
- Старые отменённые записи можно архивировать: они не участвуют в constraint.
