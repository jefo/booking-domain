---
title: "Справочник API"
description: "createBooking"
---

## createBooking

```ts
function createBooking(config: BookingConfig): Booking;
```

### BookingConfig

| Поле | Тип | Обязательно | Значение |
| --- | --- | --- | --- |
| `appointmentBook` | `AppointmentBook` | да | адаптер хранилища |
| `timezone` | `string` | да | IANA-зона по умолчанию |
| `resources` | `ResourceConfig[]` | да | ресурсы и их часы |
| `policies` | `Policies` | нет | ограничения и буферы |
| `clock` | `() => Date` | нет | источник времени, по умолчанию `new Date()` |

### ResourceConfig

| Поле | Тип | Значение |
| --- | --- | --- |
| `id` | `string` | идентификатор ресурса |
| `timezone` | `string?` | зона ресурса |
| `hours` | `Partial<Record<Weekday, TimeRange[]>>` | недельные часы |
| `breaks` | `TimeRange[]?` | ежедневные перерывы |

`Weekday` — `mon..sun`. `TimeRange` — `[from, to]` в формате `"HH:mm"`.
Если `to <= from`, окно переходит через полночь.

### Policies

| Поле | Тип | Значение |
| --- | --- | --- |
| `minNoticeMinutes` | `number?` | минимум минут до старта |
| `maxAdvanceDays` | `number?` | максимум суток вперёд (`N * 24h`) |
| `bufferBeforeMinutes` | `number?` | буфер до записи |
| `bufferAfterMinutes` | `number?` | буфер после записи |

## Booking

### availability

```ts
availability(query: AvailabilityQuery): Promise<Slot[]>;
```

| Поле | Тип | Значение |
| --- | --- | --- |
| `resourceId` | `string` | ресурс |
| `durationMinutes` | `number` | длительность услуги |
| `from` | `Date` | начало диапазона |
| `to` | `Date` | конец диапазона (не включая) |
| `stepMinutes` | `number?` | шаг сетки, по умолчанию 15 |

Возвращает старты в `[from, to)`, где услуга целиком помещается в свободное окно.

### book

```ts
book(command: BookCommand): Promise<Appointment>;
```

| Поле | Тип | Значение |
| --- | --- | --- |
| `resourceId` | `string` | ресурс |
| `clientId` | `string` | клиент |
| `start` | `Date` | начало |
| `durationMinutes` | `number` | длительность |
| `requestId` | `string` | стабильный ключ команды |

### cancel

```ts
cancel(command: CancelCommand): Promise<Appointment>;
```

`{ id: string }`. Идемпотентна.

## computeAvailability

```ts
function computeAvailability(input: AvailabilityInput): Slot[];
```

Чистая функция без I/O. Вход: `resource`, `defaultTimezone`, `durationMinutes`,
`from`, `to`, `stepMinutes`, `policies`, `busy`, `now`.

## Типы

### Appointment

```ts
interface Appointment {
  id: string;
  resourceId: string;
  clientId: string;
  start: Date;
  end: Date;
  status: "confirmed" | "cancelled";
}
```

### Slot

```ts
interface Slot { start: Date; end: Date }
```

## Адаптеры

```ts
import { memory } from "booking-domain/memory";
import { postgres } from "booking-domain/postgres";
```

`postgres(connection: string | SqlLike)`. `SqlLike`:

```ts
interface SqlLike {
  unsafe(query: string, params?: unknown[]): Promise<unknown[]>;
}
```

## Ошибки

`BookingError` с полями `code` и `details`. Классы: `SlotTakenError`,
`AppointmentNotFoundError`, `UnknownResourceError`, `PolicyViolationError`,
`IdempotencyKeyReusedError`.

## Коды ошибок

`SLOT_TAKEN`, `REQUEST_ALREADY_USED`, `APPOINTMENT_NOT_FOUND`,
`UNKNOWN_RESOURCE`, `POLICY_VIOLATION`, `INVALID_INPUT`.
