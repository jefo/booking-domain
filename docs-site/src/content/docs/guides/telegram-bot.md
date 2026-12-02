---
title: "Telegram-бот"
description: "Типичный сценарий: кнопка «записаться» с временем в callback_data. Главное — стабильный ключ идемпотентности, иначе двойной тап создаёт две записи."
---

Типичный сценарий: кнопка «записаться» с временем в `callback_data`. Главное —
стабильный ключ идемпотентности, иначе двойной тап создаёт две записи.

## Настройка

```ts
import { Bot, InlineKeyboard } from "grammy";
import { createBooking, SlotTakenError } from "booking-domain";
import { postgres } from "booking-domain/postgres";

const booking = createBooking({
  appointmentBook: postgres(process.env.DATABASE_URL!),
  timezone: "Europe/Moscow",
  resources: [{ id: "master-1", hours: { mon: [["09:00", "17:00"]] } }],
  policies: { minNoticeMinutes: 60 },
});
```

## Показ слотов

```ts
bot.command("book", async (ctx) => {
  const slots = await booking.availability({
    resourceId: "master-1",
    durationMinutes: 60,
    stepMinutes: 60,
    from: new Date(),
    to: new Date(Date.now() + 7 * 24 * 3600 * 1000),
  });

  const keyboard = new InlineKeyboard();
  for (const slot of slots.slice(0, 8)) {
    keyboard
      .text(
        slot.start.toLocaleTimeString("ru-RU", {
          timeZone: "Europe/Moscow",
          hour: "2-digit",
          minute: "2-digit",
        }),
        `slot:${slot.start.toISOString()}`,
      )
      .row();
  }

  await ctx.reply("Выберите время:", { reply_markup: keyboard });
});
```

## Запись

```ts
bot.callbackQuery(/^slot:(.+)$/, async (ctx) => {
  const iso = ctx.match[1];
  const start = new Date(iso);

  try {
    const appointment = await booking.book({
      resourceId: "master-1",
      clientId: String(ctx.from.id),
      start,
      durationMinutes: 60,
      // стабильный ключ: тот же тап не создаст вторую запись
      requestId: `tg:${ctx.chat!.id}:${ctx.callbackQuery.message!.message_id}:${iso}`,
    });

    await ctx.answerCallbackQuery("Вы записаны");
    await ctx.editMessageText(
      `Запись подтверждена: ${appointment.start.toLocaleString("ru-RU", {
        timeZone: "Europe/Moscow",
      })}`,
    );
  } catch (error) {
    if (error instanceof SlotTakenError) {
      await ctx.answerCallbackQuery({
        text: "Это время уже заняли. Выберите другое.",
        show_alert: true,
      });
      return;
    }
    throw error;
  }
});
```

## Правила

- `requestId` строится из `chat id`, `message_id` и времени. Не из
  `randomUUID()`.
- `SLOT_TAKEN` — нормальный исход, покажите другие слоты. Не ретраить.
- Не проверяйте занятость перед `book` — это гонка.
- `answerCallbackQuery` вызовите в любом случае, иначе кнопка «зависнет».

## Напоминания

Уведомления не входят в транзакцию бронирования. После успешного `book`
поставьте задачу в очередь (Outbox), а не отправляйте сообщение прямо в обработчике:
иначе повторная доставка или падение процесса превратит проблему двойной записи
в проблему потерянного подтверждения.
