import { createBooking, SlotTakenError, memory } from "../src";

/**
 * Ровно тот сценарий, ради которого SDK существует:
 * поставил, сконфигурировал, записал — без своей логики пересечений.
 */
const booking = createBooking({
	appointmentBook: memory(),
	timezone: "Europe/Moscow",
	resources: [
		{
			id: "master-1",
			hours: { mon: [["09:00", "17:00"]], sat: [["10:00", "14:00"]] },
			breaks: [["13:00", "14:00"]],
		},
	],
	clock: () => new Date("2026-11-29T00:00:00+03:00"),
});

const day = {
	from: new Date("2026-11-30T00:00:00+03:00"),
	to: new Date("2026-12-01T00:00:00+03:00"),
};

const slots = await booking.availability({
	resourceId: "master-1",
	durationMinutes: 60,
	stepMinutes: 60,
	...day,
});

console.log(`Свободных слотов: ${slots.length}`);
console.log(
	"Первый слот:",
	slots[0]?.start.toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }),
);

const first = await booking.book({
	resourceId: "master-1",
	clientId: "client-1",
	start: slots[0]!.start,
	durationMinutes: 60,
	requestId: "tg:12345:msg:678",
});

console.log("Записали:", first.id, first.start.toISOString());

// Повтор того же сообщения (двойной тап в Telegram) — та же запись.
const replay = await booking.book({
	resourceId: "master-1",
	clientId: "client-1",
	start: slots[0]!.start,
	durationMinutes: 60,
	requestId: "tg:12345:msg:678",
});

console.log("Повтор дал тот же id:", replay.id === first.id);

try {
	await booking.book({
		resourceId: "master-1",
		clientId: "client-2",
		start: slots[0]!.start,
		durationMinutes: 60,
		requestId: "tg:99999:msg:1",
	});
} catch (error) {
	if (error instanceof SlotTakenError) {
		console.log("Второй клиент получил:", error.code);
	} else {
		throw error;
	}
}
