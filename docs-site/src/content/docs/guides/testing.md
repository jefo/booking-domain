---
title: "Тесты"
description: "Тесты — это спецификация. Если поведение не описано тестом, считайте, что его нет."
---

Тесты — это спецификация. Если поведение не описано тестом, считайте, что его нет.

## Три уровня

| Уровень | Что проверяет | Где |
| --- | --- | --- |
| Домен | расчёт слотов, DST, политики | `tests/domain/` |
| Транзакции | гонки, идемпотентность, отмена | `tests/transactional/` |
| Инфраструктура | контракт `AppointmentBook`, parity с БД | `tests/infrastructure/` |

## Чистая функция

`computeAvailability` не требует БД и часов — удобно для юнит-тестов:

```ts
const slots = computeAvailability({
  resource: { id: "r", hours: { mon: [["09:00", "17:00"]] } },
  defaultTimezone: "Europe/Moscow",
  durationMinutes: 60,
  stepMinutes: 60,
  from: new Date("2026-11-30T00:00:00+03:00"),
  to: new Date("2026-12-01T00:00:00+03:00"),
  policies: {},
  busy: [{ start, end }],
  now: new Date("2026-11-29T00:00:00+03:00"),
});
```

Часы передаются через `now`, поэтому тест детерминирован.

## Интеграция на memory

```ts
const booking = createBooking({
  appointmentBook: memory(),
  timezone: "Europe/Moscow",
  resources: [{ id: "r", hours: { mon: [["09:00", "17:00"]] } }],
});
```

Так проверяются сценарии: запись, повтор, конфликт, отмена.

## Контракт хранилища

Если вы пишете свой адаптер, прогоните против него общий сьют:

```ts
describeAppointmentBookContract("my-adapter", async () => ({
  appointmentBook: myAppointmentBook(),
  reset: async () => { await clear(); },
}));
```

Сьют требует: один победитель в 20 параллельных `place`, повтор с тем же ключом
без второй записи, `key-reused` для чужого клиента, изоляцию ресурсов.

## Проверка интеграции

```bash
bun run check:integration
DATABASE_URL=... bun run check:integration
```

Восемь проверок, exit code 1 при провале. Можно ставить в CI потребителя.

## CI

```yaml
- run: bun install
- run: bun test ./tests
- run: bun run check:integration
- run: DATABASE_URL=$DATABASE_URL bun test ./tests
```

## Принцип

Сначала падающий тест, потом реализация. Для дефекта — тест, который его
воспроизводит, и только затем исправление.
