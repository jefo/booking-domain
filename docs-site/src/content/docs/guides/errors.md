---
title: "Ошибки"
description: "Все ошибки SDK имеют поле code. Ловить нужно по нему, а не по тексту сообщения: текст может измениться."
---

Все ошибки SDK имеют поле `code`. Ловить нужно по нему, а не по тексту
сообщения: текст может измениться.

```ts
import { BookingError } from "booking-domain";

try {
  await booking.book(cmd);
} catch (error) {
  if (error instanceof BookingError) {
    switch (error.code) {
      // ...
    }
  }
  throw error;
}
```

## Каталог

| `code` | HTTP | Что произошло | Что делать |
| --- | --- | --- | --- |
| `SLOT_TAKEN` | 409 | интервал уже занят | предложить другие слоты, не ретраить |
| `REQUEST_ALREADY_USED` | 409 | ключ принадлежит другому клиенту | не переиспользовать ключ |
| `APPOINTMENT_NOT_FOUND` | 404 | записи нет | вернуть 404 |
| `UNKNOWN_RESOURCE` | 400 | ресурса нет в конфиге | исправить `resources` |
| `POLICY_VIOLATION` | 422 | нарушена политика | смотреть `reason` |
| `INVALID_INPUT` | 400 | некорректные входные данные | исправить запрос |

## Policy violation

У `PolicyViolationError` есть `reason`:

| `reason` | Значение |
| --- | --- |
| `past` | старт в прошлом |
| `min-notice` | слишком поздно для `minNoticeMinutes` |
| `max-advance` | слишком рано для `maxAdvanceDays` |
| `outside-working-hours` | не помещается в часы работы |
| `break` | пересекает перерыв |

```ts
if (error instanceof PolicyViolationError && error.reason === "min-notice") {
  return reply(`Запись возможна не раньше чем через ${minNotice} минут`);
}
```

## Что ретраить

| Ошибка | Ретрай |
| --- | --- |
| `SLOT_TAKEN` | нет |
| `REQUEST_ALREADY_USED` | нет |
| `POLICY_VIOLATION` | нет |
| `APPOINTMENT_NOT_FOUND` | нет |
| сетевой сбой Postgres | да, с тем же `requestId` |

Повтор с тем же ключом безопасен: если первая попытка успела записать, вторая
вернёт ту же запись.

## Доменные ошибки

Ошибки ядра (`SlotConflictError`, `PolicyViolation`, `AppointmentMissing`)
наружу не выходят. Фасад переводит их в публичный каталог. Если вы видите
доменную ошибку — это баг SDK, а не ваш.
