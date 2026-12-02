# Changelog

## 0.3.0

- Язык предметной области вместо языка имплементации: `AppointmentBook`
  (книга записей) вместо `Storage`, `requestId` (заявка) вместо
  технического `idempotencyKey`.
- Операции книги: `place`, `release`, `appointment`, `appointmentForRequest`,
  `appointmentsOf` — вместо `claim`/`busy`/`findById`/`markCancelled`.
- Исходы размещения: `placed`, `already-placed`, `slot-taken`, `request-used`.
- Архитектура SotaJS 0.5: `defineFeature` / `defineCore`, агрегат
  `Appointment`, порты на уровне приложения.
- Изоляция — один DI-store на процесс: один `createBooking()` на процесс;
  `dispose()` освобождает порты.
- Порты говорят доменным `AppointmentState`; публичный DTO — только на границе.
- Порт `Storage` и папка `infrastructure/ports` удалены.
- Адаптеры `memory` и `postgres`; миграция с `EXCLUDE USING gist` и
  `request_id`.
- Контрактные тесты `AppointmentBook`, property-тест домен ↔ БД.
- `check:integration` — 8 проверок для агента и CI.
- `AGENTS.md` — правила интеграции.
- Документация: генератор `docs-src` → `docs`, GitHub Pages.
- Сборка ESM + `.d.ts`, проверена установкой из tarball на Node 24.

## 0.2.0

- Домен на SotaJS: VO `TimeSlot`, агрегат `Appointment`, zod-инварианты.
- Слои: `domain/` → `application/` → `infrastructure/`.
- Порт с единственной точкой атомарности.
- Идемпотентность через обязательный ключ команды.
- Часовые пояса и DST без внешних зависимостей.

## 0.1.0

- Первое DDD-ядро, вынесенное из Telegram-бота: слоты, заявки, отмена.
