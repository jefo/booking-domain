# booking — SDK записи на услуги

[Документация](https://jefo.github.io/booking-domain/) · [AGENTS.md](./AGENTS.md) · [npm](https://www.npmjs.com/package/booking-domain)

**Статус: зелёная фаза.** Домен и memory-адаптер покрыты тестами.
Postgres-адаптер написан и снабжён миграцией, но не проверен на живой БД.

Спека — это `README.md` + `tests/`. Если реализация требует изменить API ниже — гипотеза DX не прошла.

---

## Установка

```bash
bun add booking-domain
# или: npm install booking-domain
```

## Целевой API

```ts
import { createBooking, memory } from "./src";

const booking = createBooking({
  appointmentBook: memory(),
  timezone: "Europe/Moscow",
  resources: [{
    id: "master-1",
    hours: { mon: [["09:00", "17:00"]], sat: [["10:00", "14:00"]] },
    breaks: [["13:00", "14:00"]],
  }],
});

const slots = await booking.availability({
  resourceId: "master-1",
  durationMinutes: 60,
  from: new Date("2026-11-30T00:00:00+03:00"),
  to: new Date("2026-12-01T00:00:00+03:00"),
});

const appointment = await booking.book({
  resourceId: "master-1",
  clientId: "client-1",
  start: slots[0].start,
  durationMinutes: 60,
  requestId: "tg:12345:msg:678",
});
```

Три вызова. Ни одного обязательного параметра, которого нет в примере.

---

## Что гарантируется

| Гарантия | Что значит | Где проверяется |
|---|---|---|
| No double booking | Две конкурентные команды на один интервал одного ресурса — ровно одна проходит | `tests/transactional/concurrency.spec.ts` |
| Повтор заявки | Тот же `requestId` не создаёт вторую запись | `tests/transactional/requests.spec.ts` |
| Temporal correctness | Таймзоны и переходы на летнее время не создают несуществующих и не теряют существующие слоты | `tests/domain/timezone.spec.ts` |
| Domain/DB parity | Правило в домене и constraint в БД дают одинаковый вердикт на любых интервалах | `tests/infrastructure/parity.spec.ts` |
| Resource isolation | Занятость одного ресурса не влияет на другой | `tests/transactional/concurrency.spec.ts` |

`requestId` **обязателен**. Это не опция: без него двойной тап в Telegram создаёт две записи.

## Чего здесь нет (сознательно)

- ресторанных посадок (вместимость, оборот столов — другая задача);
- отелей и продажи по ночам/тарифам;
- встреч 1:1 по ссылке доступности;
- групповых классов и мест;
- платежей, уведомлений, авторизации, UI.

Это не «пока не сделано», это **не наша предметная область**. Если нужно — берите другой инструмент.

---

## Контракты, которые легко нарушить

**Интервалы полуоткрытые:** `[start, end)`. Занято `[09:00, 10:00)` — значит `10:00` свободно.
Сравнение — только `start < other.end && end > other.start`.

**Буфер расширяет занятость наружу:** запись `[10:00, 11:00)` при `bufferBefore=15, bufferAfter=15`
занимает `[09:45, 11:15)`.

**В домене хранится Instant, не локальное время.** `Appointment.start` — момент времени.
Недельные часы и перерывы трактуются в таймзоне ресурса. Поэтому переход на летнее время
не ломает уже созданные записи.

**Сетка стартов:** `stepMinutes` (по умолчанию 15) — шаг, с которым предлагаются начала.
Слот попадает в ответ, только если `start + durationMinutes` целиком помещается в свободное окно.

**`requestId` уникален в пределах ресурса** — `(resourceId, requestId)`.
Повтор с тем же ключом возвращает ту же запись. Тот же ключ с другим `clientId` —
ошибка `REQUEST_ALREADY_USED`, а не тихая подмена записи.

**Время берётся из `config.clock`** (по умолчанию `() => new Date()`). Без этого
политики `minNotice` / `maxAdvance` нельзя проверить детерминированно, а значит
и нельзя гарантировать.

---

## Граница надёжности

Всё, что касается гонок, заканчивается на одном порте — `place` в
`application/appointment-book.feature.ts`:

```ts
place: port<(input: { appointment: AppointmentState }) => Placement>();

type Placement =
  | { status: "placed"; appointment }         // запись размещена
  | { status: "already-placed"; appointment } // заявка уже исполнена
  | { status: "slot-taken" }                  // время занято
  | { status: "request-used" };               // заявка другого клиента
```

Домен считает доступность и формирует команду. `place` — единственная точка
атомарности. In-memory адаптер защищает только **один процесс**; это не
production-гарантия. Production-гарантия — `postgres()`, где пересечение
запрещено constraint'ом:

```sql
EXCLUDE USING gist (
  resource_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
) WHERE (status = 'confirmed')
```

Миграции **не применяются автоматически** при создании клиента. Они лежат в
`migrations/0001_init.sql` и накатываются явно.

---

## Структура

```
src/
├── domain/                  ядро БЛ
│   ├── appointment.aggregate.ts  агрегат (sotajs): инварианты, actions
│   ├── time-slot.ts         VO (sotajs)
│   ├── working-calendar.ts  окна работы, переход через полночь
│   ├── timezone.ts          локальное время ↔ Instant, DST
│   ├── policy.ts            min notice, горизонт, буферы
│   └── availability.ts      доменный сервис расчёта слотов
├── application/             оркестрация и контракты
│   ├── booking.feature.ts   defineFeature: порты бронирования
│   ├── persistence.feature.ts  defineFeature: порты хранилища
│   ├── dto.ts               DTO и типы команд
│   ├── booking.contract.ts  BookingConfig + Booking
│   ├── *.command.ts         команды (book, cancel)
│   └── *.query.ts           запросы (availability)
├── infrastructure/
│   ├── adapters/booking.adapter.ts  реализует BookingFeature
│   ├── memory.appointment-book.ts   реализует AppointmentBook
│   └── postgres.appointment-book.ts
├── composition.ts           defineCore + bind на каждый инстанс
├── facade/                  computeAvailability, перевод в публичный DTO
├── contract/errors.ts       публичный каталог ошибок
└── shared/interval.ts       Interval, overlaps
```

### Как устроено по SotaJS

- **Фича** — `defineFeature` в `application/booking.feature.ts`: единый
  контракт приложения и инфраструктуры.
- **Use case** получает зависимости через `BookingFeature.use()`, а не
  аргументами.
- **Порты** — функциональные контракты `port<...>()` в
  `application/*.feature.ts`. Это не интерфейсы: их связывает композиция.
- **Композиция** — `defineCore({ booking: ports })` и `core.bind(...)`.
- **Один инстанс на процесс** — SotaJS использует один DI-store на процесс.
  `defineFeature` возвращает сам объект портов, `createBooking()` привязывает
  адаптер, `dispose()` освобождает порты. Повторный `createBooking()`
  перепривязывает порты.
- **Домен** — агрегат `Appointment`; команда восстанавливает его из DTO
  (`Appointment.create(dto)`), а адаптер работает с DTO.

### Две формы одного понятия

| Форма | Тип | Где | Особенность |
| --- | --- | --- | --- |
| Публичный DTO | `Appointment` | `application/dto.ts` | без `requestId` |
| Домен | `AppointmentState` | `domain/appointment.aggregate.ts` | инварианты, zod; язык портов |

Порт `place` говорит на языке домена: принимает и возвращает
`AppointmentState`. Публичный DTO формируется в `facade/`.

Правила для агента-интегратора — `AGENTS.md`. Проверка интеграции —
`bun run check:integration`.

## Известные ограничения

- Буферы проверяются в приложении; constraint в БД покрывает только «сырые»
  интервалы. Гонка ровно на границе буфера теоретически возможна.
- `resources` живут в конфиге, а не в хранилище: добавить мастера без
  редеплоя нельзя.
- Окна отмены в API нет.

---

## Проверено на живой БД

- 20 параллельных `place` на один интервал → 1 `placed`, 19 `slot-taken`.
- **10 отдельных процессов** → 1 `placed`, 9 `slot-taken`, в таблице одна строка.
- Property-тест: 100 случайных интервалов, вердикт домена совпадает с constraint в БД.

## Запуск

```bash
bun install

# без БД (memory)
bun test ./tests

# с Postgres
docker compose up -d --wait     # или: bun run db:up
bun run test:pg

# демо
bun run examples/basic.ts
```

Если docker/podman недоступны — тот же Postgres 17 поднимается локально:

```bash
./scripts/db-local.sh
DATABASE_URL=postgres://booking@127.0.0.1:55432/booking bun test ./tests
```

Схема накатывается из `migrations/0001_init.sql`: в compose — через
`/docker-entrypoint-initdb.d`, локально — скриптом. Автоматически при
создании клиента миграции не применяются.

`legacy/` — исходное DDD-ядро, из которого проект вырос. Оставлено для истории, в сборку не входит.
