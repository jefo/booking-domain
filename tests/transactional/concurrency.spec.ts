import { describe, expect, it } from "bun:test";
import { SlotTakenError } from "../../src";
import { at, makeBooking, MONDAY } from "../support";

const slot = at(`${MONDAY}T10:00:00+03:00`);

describe("concurrency — гонки за слот", () => {
	it("20 параллельных бронирований одного слота — ровно одно проходит", async () => {
		const booking = makeBooking();

		const results = await Promise.allSettled(
			Array.from({ length: 20 }, (_, i) =>
				booking.book({
					resourceId: "master-1",
					clientId: `client-${i}`,
					start: slot,
					durationMinutes: 60,
					requestId: `key-${i}`,
				}),
			),
		);

		const fulfilled = results.filter((r) => r.status === "fulfilled");
		const rejected = results.filter(
			(r): r is PromiseRejectedResult => r.status === "rejected",
		);

		expect(fulfilled).toHaveLength(1);
		expect(rejected).toHaveLength(19);
		for (const r of rejected) {
			expect(r.reason).toBeInstanceOf(SlotTakenError);
		}
	});

	it("ресурсы изолированы: одно время, разные мастера — обе записи проходят", async () => {
		const booking = makeBooking({
			resources: [
				{ id: "master-1", hours: { mon: [["09:00", "17:00"]] } },
				{ id: "master-2", hours: { mon: [["09:00", "17:00"]] } },
			],
		});

		const [a, b] = await Promise.all([
			booking.book({
				resourceId: "master-1",
				clientId: "c-1",
				start: slot,
				durationMinutes: 60,
				requestId: "k-1",
			}),
			booking.book({
				resourceId: "master-2",
				clientId: "c-2",
				start: slot,
				durationMinutes: 60,
				requestId: "k-2",
			}),
		]);

		expect(a.status).toBe("confirmed");
		expect(b.status).toBe("confirmed");
	});
});

describe("cancellation — освобождает время", () => {
	it("после отмены слот снова доступен", async () => {
		const booking = makeBooking();

		const appointment = await booking.book({
			resourceId: "master-1",
			clientId: "c-1",
			start: slot,
			durationMinutes: 60,
			requestId: "k-1",
		});

		await booking.cancel({ id: appointment.id });

		const slots = await booking.availability({
			resourceId: "master-1",
			durationMinutes: 60,
			from: at(`${MONDAY}T00:00:00+03:00`),
			to: at("2026-12-01T00:00:00+03:00"),
		});

		expect(slots.map((x) => x.start.toISOString())).toContain(
			"2026-11-30T07:00:00.000Z",
		); // 10:00 MSK снова свободно
	});
});
