import { describe, expect, it } from "bun:test";
import { memory, postgres } from "../../src";
import { describeAppointmentBookContract } from "./appointment-book-contract";

const postgresUrl = process.env["DATABASE_URL"];
const PARITY_RESOURCE = "parity";

describeAppointmentBookContract("memory", async () => ({
	book: memory(),
	reset: async () => {},
}));

const describePg = postgresUrl ? describe : describe.skip;

describePg("AppointmentBook — postgres", () => {
	const sql = new Bun.SQL(postgresUrl!);
	const book = postgres(sql);

	describeAppointmentBookContract(
		"postgres",
		async () => ({
			book,
			// Bun запускает файлы параллельно: чистим только свой префикс.
			reset: async () => {
				await sql.unsafe(
					"DELETE FROM appointments WHERE resource_id LIKE 'pg\\_%' ESCAPE '\\'",
				);
			},
		}),
		{ resourcePrefix: "pg_" },
	);
});

/**
 * Property-тест: домен и constraint в БД не должны разъезжаться.
 * Ловит ровно тот класс бага, когда в домене добавили буфер, а в SQL — нет.
 */
const itPg = postgresUrl ? it : it.skip;

itPg("домен и БД дают одинаковый вердикт на случайных интервалах", async () => {
	const sql = new Bun.SQL(postgresUrl!);
	const book = postgres(sql);
	await sql.unsafe("DELETE FROM appointments WHERE resource_id = $1", [
		PARITY_RESOURCE,
	]);

	// Детерминированный LCG: тест воспроизводим.
	let seed = 42;
	const rnd = () => {
		seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
		return seed / 2_147_483_648;
	};

	const base = Date.parse("2026-11-30T00:00:00+03:00");
	const hour = 3_600_000;
	const booked: Array<{ start: number; end: number }> = [];

	for (let i = 0; i < 100; i++) {
		const startMs = base + Math.floor(rnd() * 12) * hour;
		const endMs = startMs + (1 + Math.floor(rnd() * 3)) * hour;

		const overlaps = booked.some((b) => startMs < b.end && endMs > b.start);

		const result = await book.place({
			appointment: {
				// Бизнес-идентификатор записи в тесте не важен.
				id: `parity-${i}`,
				resourceId: PARITY_RESOURCE,
				clientId: "c",
				start: new Date(startMs),
				end: new Date(endMs),
				status: "confirmed",
				requestId: `parity-${i}`,
			},
		});

		if (overlaps) {
			expect(result.status).toBe("slot-taken");
			continue;
		}

		expect(result.status).toBe("placed");
		booked.push({ start: startMs, end: endMs });
	}
});
