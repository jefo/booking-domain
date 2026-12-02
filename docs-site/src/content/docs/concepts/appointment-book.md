---
title: "Книга записей"
description: "Порт"
---

## Порт

`AppointmentBook` — книга записей. Это порт уровня приложения на языке
предметной области, а не «хранилище» и не универсальный интерфейс.
Объявлен в `application/appointment-book.feature.ts`:

```ts
export const AppointmentBookFeature = defineFeature({
  place: port<(input: { appointment: AppointmentState }) => Placement>(),
  release: port<(input: { appointmentId: string }) => void>(),
  appointment: port<(input: { appointmentId: string }) => AppointmentState | null>(),
  appointmentForRequest: port<(input: { resourceId: string; requestId: string }) => AppointmentState | null>(),
  appointmentsOf: port<(input: { resourceId: string; period: Period }) => AppointmentState[]>(),
});
```

Готовый набор функций — `AppointmentBook`. Именно его возвращают `memory()`
и `postgres()`, и именно его принимает `createBooking({ appointmentBook })`.

`place` — единственное атомарное действие. Возвращает бизнес-исход:

| Статус | Значение |
| --- | --- |
| `placed` | запись размещена |
| `already-placed` | заявка уже исполнена, возвращена та же запись |
| `slot-taken` | время занято |
| `request-used` | заявка принадлежит другому клиенту |

## Контракт

Любой адаптер книги обязан выполнять:

1. **Concurrency.** Две конкурентные `place` на пересекающиеся интервалы
   одного ресурса — ровно одна `placed`. Требование действует между
   процессами.
2. **Заявка.** `requestId` уникален в пределах ресурса. Повтор возвращает
   `already-placed` с той же записью, даже если первый вызов ещё не
   завершился.
3. **Изоляция.** `place` не меняет записи других ресурсов.

Контракт проверяется одним сьютом против каждого адаптера:
`tests/infrastructure/appointment-book-contract.ts`.

## memory

```ts
import { memory } from "booking-domain/memory";
```

Подходит для тестов и демо. `place` синхронен внутри процесса, поэтому гонок
в одном рантайме нет. **Между процессами гарантии нет** — это не production.

## postgres

```ts
import { postgres } from "booking-domain/postgres";
const appointmentBook = postgres(process.env.DATABASE_URL!);
```

Гарантия живёт не в коде, а в схеме:

```sql
ALTER TABLE appointments ADD CONSTRAINT appointments_no_overlap
  EXCLUDE USING gist (
    resource_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  )
  WHERE (status = 'confirmed');
```

Интервалы полуоткрытые — как в домене. Отменённые записи не участвуют.

Вставка сериализуется на ресурс через `pg_advisory_xact_lock` в том же
statement. Без этого массовые одновременные вставки в exclusion-индекс могут
давать deadlock.

## Почему миграции не автоматические

`createBooking` не создаёт таблицы. Автоматическая миграция при инициализации —
удобно на демо и опасно в production: она меняет схему в момент, когда
приложение об этом не просило.

Схема лежит в `migrations/0001_init.sql` и накатывается явным шагом.

## Проверка на живой БД

```bash
DATABASE_URL=... bun test ./tests
```

Что подтверждено:

- 20 параллельных `place` на один интервал → 1 успех, 19 `slot-taken`;
- 10 отдельных процессов → 1 успех, 9 конфликтов, одна строка в таблице;
- property-тест: 100 случайных интервалов, вердикт домена совпадает с БД.
