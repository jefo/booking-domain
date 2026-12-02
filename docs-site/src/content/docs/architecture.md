---
title: "Архитектура"
description: "Проект построен на SotaJS: гексагональная архитектура + DDD. Ключевые механизмы фреймворка — defineFeature, defineCore и агрегаты."
---

Проект построен на SotaJS: гексагональная архитектура + DDD. Ключевые
механизмы фреймворка — `defineFeature`, `defineCore` и агрегаты.

## Слои

```
domain/                             агрегат, VO, политики, расчёт слотов
            ↑
application/                        booking.feature.ts, commands, queries
            ↑
application/dto.ts + *.feature.ts   DTO и функциональные порты
            ↑
infrastructure/adapters, persistence    реализация фичи и хранилища
            ↑
composition.ts                      defineCore + bind на каждый инстанс
```

Зависимости идут внутрь. Домен не импортирует `application/`,
`infrastructure/` и `facade/`.

## Поток команды `book`

```
book(command)
  → bookAppointmentCommand
    → feature.use()
      → findResource, getPolicies, appointmentForRequest
      → now, findBusyIntervals
    → Appointment.create(...)        агрегат проверяет инварианты
    → placeAppointment(...)          атомарная запись через порт
  → toPublicAppointment(dto)         фасад убирает requestId
```

Команда восстанавливает агрегат из DTO, вызывает его действия и сохраняет
результат через порт. Домен не знает ни про SQL, ни про транспорт.

## Фича и композиция

`defineFeature` возвращает сам объект портов (плюс не-enumerable `use()`),
поэтому отдельная фабрика не нужна:

```ts
export const BookingFeature = defineFeature({
  placeAppointment: port<(input: { appointment: AppointmentState }) => Placement>(),
  appointmentForRequest: port<(input: { resourceId: string; requestId: string }) => AppointmentState | null>(),
  // ...
});
```

Use case получает реализации хуком:

```ts
const { placeAppointment, appointmentForRequest } = BookingFeature.use();
```

Композиция — в `composition.ts`:

```ts
const core = defineCore({ booking: BookingFeature });

export function createBooking(config: BookingConfig): Booking {
  core.bind({ booking: new BookingAdapter({ ... }) });
  core.validate();
  // ...
}
```

Адаптер типизируется самой фичей:

```ts
class BookingAdapter implements FeaturePorts<typeof BookingFeature> {
  async placeAppointment(input: { appointment: AppointmentState }): Promise<Placement> { ... }
}
```

SotaJS использует один DI-store на процесс. Один инстанс SDK на процесс;
`booking.dispose()` освобождает порты, повторный `createBooking()`
перепривязывает их.

## Домен

`Appointment` — агрегат, а не анемичная запись:

- схема zod проверяет `end > start` и допустимые статусы;
- `actions.cancel()` меняет состояние и возвращает доменное событие;
- `getPendingEvents()` отдаёт события для будущего outbox.

Агрегат восстанавливается в команде: `Appointment.create(state)`. Адаптер
книги работает с `AppointmentState` и агрегат не знает.

## Две формы одного понятия

| Форма | Тип | Где | Особенность |
| --- | --- | --- | --- |
| Публичный DTO | `Appointment` | `application/dto.ts` | без `requestId` |
| Домен | `AppointmentState` | `domain/appointment.aggregate.ts` | инварианты, zod; язык портов |

Порт принимает и возвращает `AppointmentState`. Публичный `Appointment`
формируется в `facade/`.

## Почему `computeAvailability` не в домене

Бизнес-логика доступности — `computeSlots` в `domain/availability.ts`: окна,
буферы, политики, шаг, DST. Она ничего не знает про DTO.

Публичная `computeAvailability` (`facade/compute-availability.ts`) — только
перевод: `ResourceConfig → ResourceDto`, `Policies → AvailabilityPolicy`,
`Interval → Slot`. Если положить её в домен, домен начнёт зависеть от
публичного контракта.

Через `booking.availability()` вызывается тот же `computeSlots`, просто данные
приходят из портов.

## Тесты

- `tests/domain/` — чистая логика, без портов.
- `tests/transactional/` — команды: гонки, идемпотентность, отмена.
- `tests/infrastructure/` — контракт `AppointmentBook` и parity с БД.

Тесты проверяют поведение через публичный API, а не внутренние классы.
