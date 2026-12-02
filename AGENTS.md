# AGENTS.md — правила интеграции booking

Ты — агент, который встраивает этот SDK в чужой проект. Этот файл — контракт.
Не проектируй бронирование заново и не пиши свою проверку пересечений.

## 0. Перед началом

1. Прочитай `README.md` и `tests/**` — это спецификация, а не примеры.
2. Прогони проверку окружения:

```bash
bun run check:integration
DATABASE_URL=... bun run check:integration   # если есть Postgres
```

Зелёный вывод (`8/8 passed`) — можно интегрировать. Красный — чини окружение,
а не SDK.

## 1. Жёсткие правила

| Всегда | Никогда |
|---|---|
| `book()` — единственное решение о занятости | не проверяй пересечения сам |
| передавай `requestId` | не генерируй его случайно на каждую попытку |
| храни время как `Date` (Instant) | не храни «2026-11-30 10:00» строкой |
| обрабатывай ошибки по `.code` | не сравнивай текст `error.message` |
| `postgres()` в production | не используй `memory()` в production |
| один `createBooking()` на конфигурацию | не делай глобальный синглтон |
| миграции накатывай явно | не вызывай `CREATE TABLE` из кода |

## 2. Минимальная интеграция

```ts
import { createBooking } from "booking-domain";
import { postgres } from "booking-domain/postgres";

const booking = createBooking({
  appointmentBook: postgres(process.env.DATABASE_URL!),
  timezone: "Europe/Moscow",
  resources: [{ id: "master-1", hours: { mon: [["09:00", "17:00"]] } }],
});

const slots = await booking.availability({
  resourceId: "master-1",
  durationMinutes: 60,
  from,
  to,
});

const appointment = await booking.book({
  resourceId: "master-1",
  clientId: "client-1",
  start: slots[0].start,
  durationMinutes: 60,
  requestId: `tg:${chatId}:${messageId}`,
});
```

Больше ничего для бронирования не требуется. Если приходится добавить
обязательный шаг — это баг DX, зафиксируй его, а не обходи.

## 3. Поток «показать слоты → записать»

`availability()` — рекомендация. `book()` — единственная правда.

```
availability()  →  пользователь выбрал  →  book(start=выбранный)
```

Между `availability` и `book` слот мог занять кто-то другой. Это нормально:
`book` вернёт `SLOT_TAKEN`. Не пересчитывай доступность «на всякий случай»
и не вставляй запись напрямую.

## 4. Каталог ошибок

Ловить только по `.code`:

| `code` | HTTP | Что делать |
|---|---|---|
| `SLOT_TAKEN` | 409 | предложить другие слоты. **Не ретраить** |
| `REQUEST_ALREADY_USED` | 409 | заявка принадлежит другому клиенту. Не переиспользовать |
| `APPOINTMENT_NOT_FOUND` | 404 | запись не существует |
| `UNKNOWN_RESOURCE` | 400 | ошибка конфигурации `resources` |
| `POLICY_VIOLATION` | 422 | смотреть `.reason`: `past`, `min-notice`, `max-advance`, `outside-working-hours`, `break` |
| `INVALID_INPUT` | 400 | ошибка входных данных |

`SLOT_TAKEN` — ожидаемый исход, а не сбой. Ретрай на него запрещён: он
воспроизведёт конфликт и создаст нагрузку.

## 5. Время

- `Date` в публичном API — это **момент времени**, не «локальные 10:00».
- `hours` и `breaks` трактуются в таймзоне ресурса (`resource.timezone`
  или `config.timezone`).
- Не конвертируй вручную через `setHours` — это ломает DST.
- Для отображения используй `Intl`:

```ts
new Intl.DateTimeFormat("ru-RU", {
  timeZone: resource.timezone,
  dateStyle: "short",
  timeStyle: "short",
}).format(appointment.start);
```

## 6. Политики — это конфиг

`minNoticeMinutes`, `maxAdvanceDays`, `bufferBeforeMinutes`,
`bufferAfterMinutes` передаются в `createBooking`. Не дублируй их проверки
в своём коде: они уже применяются в `availability` и `book`.

`maxAdvanceDays` — это ровно `N * 24h` от `now`, не «календарные дни».

## 7. Анти-паттерны

**Свой перебор пересечений**

```ts
// НЕЛЬЗЯ
const clash = appointments.some(a => a.start < end && a.end > start);
if (clash) throw new Error("busy");
```

**Проверка и вставка раздельно**

```ts
// НЕЛЬЗЯ: гонка между проверкой и записью
const busy = await booking.availability({...});
if (busy.length === 0) await db.insert(appointment);
```

**Ретрай на конфликт**

```ts
// НЕЛЬЗЯ
try { await booking.book(cmd); } catch { await booking.book(cmd); }
```

**Случайный ключ идемпотентности**

```ts
// НЕЛЬЗЯ: повтор создаст вторую запись
requestId: crypto.randomUUID()

// НУЖНО: стабильный идентификатор команды
requestId: `order:${orderId}`
```

**Локальное время в БД**

```ts
// НЕЛЬЗЯ
start: "2026-11-30 10:00"
```

## 8. Что нельзя менять без теста

- публичные DTO в `src/application/dto.ts`;
- контракты портов в `src/application/*.feature.ts`;
- схему и constraint в `migrations/0001_init.sql`.

Порядок: сначала падающий тест в `tests/`, потом изменение.

## 9. Чек-лист перед сдачей

- [ ] `bun run check:integration` — зелёный (и с `DATABASE_URL`)
- [ ] `bun test ./tests` — зелёный
- [ ] `requestId` стабилен между ретраями и повторными доставками
- [ ] своей проверки пересечений в коде нет
- [ ] `timezone` у каждого ресурса осмысленный
- [ ] `memory()` не попал в production-конфиг
- [ ] миграция накатывается отдельным шагом

## 10. Если работаешь над самим SDK

- Архитектура — SotaJS: `domain/` → `application/` → `infrastructure/`.
- Порты объявляются в `application/booking.feature.ts` через `defineFeature`.
- Use case получает зависимости через `BookingFeature.use()`, не аргументами.
- Композиция — `defineCore({ booking: BookingFeature })` + `core.bind(...)`.
  `defineFeature` уже возвращает объект портов; отдельная фабрика не нужна.
  SotaJS использует один DI-store на процесс: один инстанс SDK на процесс,
  `dispose()` освобождает порты.
- Домен не импортирует `application/`, `infrastructure/`, `facade/`.
- Агрегаты — через `createAggregate` (инварианты, actions, события).
- Порты и адаптеры говорят на языке домена — `AppointmentState`.
  Публичный DTO формируется только в `facade/`.
- Перевод в публичный DTO — только в `facade/`.
- Публичные ошибки — только из `src/contract/errors.ts`; доменные не протекают.
- Цикл: красный тест → минимальная реализация → зелёный.
