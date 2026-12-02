---
title: "Быстрый старт"
description: "Установка"
---

## Установка

```bash
bun add booking-domain
# или: npm install booking-domain
```

Нужен TypeScript 5+ и среда с поддержкой ESM. Для Postgres — PostgreSQL 16+.

## Первое бронирование на memory

`memory()` не требует ничего, кроме самого пакета. Подходит для тестов и демо.

```ts
import { createBooking } from "booking-domain";
import { memory } from "booking-domain/memory";

const booking = createBooking({
  appointmentBook: memory(),
  timezone: "Europe/Moscow",
  resources: [
    { id: "master-1", hours: { mon: [["09:00", "17:00"]] } },
  ],
});

const from = new Date("2026-11-30T00:00:00+03:00");
const to = new Date("2026-12-01T00:00:00+03:00");

const slots = await booking.availability({
  resourceId: "master-1",
  durationMinutes: 60,
  stepMinutes: 60,
  from,
  to,
});

const appointment = await booking.book({
  resourceId: "master-1",
  clientId: "client-1",
  start: slots[0].start,
  durationMinutes: 60,
  requestId: "order:42",
});
```

`2026-11-30` — понедельник. Ответ содержит старты с 09:00 до 16:00.

## Postgres

```bash
docker compose up -d --wait
```

Compose поднимает `postgres:17-alpine`, монтирует `migrations/` в
`/docker-entrypoint-initdb.d` и применяет схему при первом старте пустого тома.

```ts
import { postgres } from "booking-domain/postgres";

const booking = createBooking({
  appointmentBook: postgres(process.env.DATABASE_URL!),
  timezone: "Europe/Moscow",
  resources: [{ id: "master-1", hours: { mon: [["09:00", "17:00"]] } }],
});
```

`postgres(connectionString)` использует `Bun.SQL`. На Node передайте свой адаптер:

```ts
const appointmentBook = postgres({
  unsafe: (query, params) => pool.query(query, params).then((r) => r.rows),
});
```

## Проверка интеграции

```bash
bun run check:integration
DATABASE_URL=... bun run check:integration
```

Восемь проверок: создание, повтор, конфликт, 20 параллельных, отмена, Instant,
DST. Зелёный вывод означает, что окружение и адаптер собраны правильно.

## Что дальше

- [Доступность](./concepts/availability/) — как считаются слоты.
- [Бронирование](./concepts/booking/) — почему `requestId` обязателен.
- [Хранилище](./concepts/appointment-book/) — где живёт гарантия против гонок.
