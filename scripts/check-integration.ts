/**
 * Проверка интеграции booking для агента/CI.
 *
 *   bun run scripts/check-integration.ts                       # memory
 *   DATABASE_URL=postgres://... bun run scripts/check-integration.ts
 *
 * Проверяет не «работает ли SDK», а «не сломал ли интегратор гарантии».
 * Выход с кодом 1 при любом провале.
 */
import {
	computeAvailability,
	createBooking,
	memory,
	postgres,
	SlotTakenError,
} from "../src";

const url = process.env["DATABASE_URL"];
const appointmentBook = url ? postgres(url) : memory();
const using = url ? "postgres" : "memory";

const runId = `check-${Date.now()}`;
const resourceId = runId;

const booking = createBooking({
	appointmentBook,
	timezone: "Europe/Moscow",
	resources: [
		{
			id: resourceId,
			hours: { mon: [["09:00", "17:00"]] },
		},
	],
	clock: () => new Date("2026-11-30T00:00:00+03:00"),
});

const results: Array<{ name: string; ok: boolean; detail?: string }> = [];

function assert(condition: unknown, message: string): void {
	if (!condition) throw new Error(message);
}

async function expectCode(
	fn: () => Promise<unknown>,
	code: string,
): Promise<void> {
	try {
		await fn();
	} catch (error) {
		const actual = (error as { code?: string } | null)?.code;
		assert(actual === code, `ожидали ${code}, получили ${String(actual)}`);
		return;
	}
	throw new Error(`ожидали ошибку ${code}, но вызов прошёл`);
}

async function check(name: string, fn: () => Promise<void>): Promise<void> {
	try {
		await fn();
		results.push({ name, ok: true });
	} catch (error) {
		results.push({
			name,
			ok: false,
			detail: error instanceof Error ? error.message : String(error),
		});
	}
}

const at = (time: string): Date => new Date(`2026-11-30T${time}:00+03:00`);
const day = { from: at("00:00"), to: new Date("2026-12-01T00:00:00+03:00") };

let replaySource = "";

await check("book создаёт запись", async () => {
	const appointment = await booking.book({
		resourceId,
		clientId: "client-1",
		start: at("10:00"),
		durationMinutes: 60,
		requestId: `${runId}:book`,
	});
	replaySource = appointment.id;
	assert(appointment.status === "confirmed", "статус должен быть confirmed");
});

await check("повтор с тем же ключом возвращает ту же запись", async () => {
	const replay = await booking.book({
		resourceId,
		clientId: "client-1",
		start: at("10:00"),
		durationMinutes: 60,
		requestId: `${runId}:book`,
	});
	assert(replay.id === replaySource, "id повтора не совпал с исходным");
});

await check("тот же ключ с другим clientId отклоняется", async () => {
	await expectCode(
		() =>
			booking.book({
				resourceId,
				clientId: "intruder",
				start: at("10:00"),
				durationMinutes: 60,
				requestId: `${runId}:book`,
			}),
		"REQUEST_ALREADY_USED",
	);
});

await check("занятый слот → SLOT_TAKEN", async () => {
	await expectCode(
		() =>
			booking.book({
				resourceId,
				clientId: "client-2",
				start: at("10:00"),
				durationMinutes: 60,
				requestId: `${runId}:conflict`,
			}),
		"SLOT_TAKEN",
	);
});

await check("20 параллельных бронирований → ровно одно", async () => {
	const settled = await Promise.allSettled(
		Array.from({ length: 20 }, (_, i) =>
			booking.book({
				resourceId,
				clientId: `parallel-${i}`,
				start: at("11:00"),
				durationMinutes: 60,
				requestId: `${runId}:parallel:${i}`,
			}),
		),
	);
	const ok = settled.filter((r) => r.status === "fulfilled").length;
	const conflicts = settled.filter(
		(r) =>
			r.status === "rejected" && r.reason instanceof SlotTakenError,
	).length;

	assert(ok === 1, `успешных должно быть 1, было ${ok}`);
	assert(conflicts === 19, `конфликтов должно быть 19, было ${conflicts}`);
});

await check("отмена освобождает слот", async () => {
	const appointment = await booking.book({
		resourceId,
		clientId: "client-3",
		start: at("12:00"),
		durationMinutes: 60,
		requestId: `${runId}:cancel`,
	});
	await booking.cancel({ id: appointment.id });

	const slots = await booking.availability({
		resourceId,
		durationMinutes: 60,
		stepMinutes: 60,
		...day,
	});
	const start = at("12:00").getTime();
	assert(
		slots.some((slot) => slot.start.getTime() === start),
		"слот 12:00 не вернулся после отмены",
	);
});

await check("Instant, а не локальное время", async () => {
	const slots = await booking.availability({
		resourceId,
		durationMinutes: 60,
		stepMinutes: 60,
		...day,
	});
	assert(slots[0]?.start.toISOString() === "2026-11-30T06:00:00.000Z", "09:00 MSK должно быть 06:00Z");
});

await check("DST spring forward: нет несуществующего часа", async () => {
	const slots = computeAvailability({
		resource: {
			id: "dst",
			timezone: "Europe/Berlin",
			hours: { sun: [["00:00", "06:00"]] },
		},
		defaultTimezone: "Europe/Berlin",
		durationMinutes: 60,
		stepMinutes: 60,
		from: new Date("2026-03-29T00:00:00+01:00"),
		to: new Date("2026-03-30T00:00:00+02:00"),
		policies: {},
		busy: [],
		now: new Date("2026-03-28T00:00:00+01:00"),
	});
	assert(slots.length === 5, `ожидали 5 слотов, было ${slots.length}`);
});

for (const result of results) {
	const mark = result.ok ? "PASS" : "FAIL";
	console.log(`${mark}  ${result.name}${result.detail ? ` — ${result.detail}` : ""}`);
}

const failed = results.filter((result) => !result.ok).length;
console.log(
	`\n${results.length - failed}/${results.length} passed (book: ${using})`,
);

if (failed > 0) process.exit(1);
