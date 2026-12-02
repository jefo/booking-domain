import { describe, expect, it } from "bun:test";
import { at, makeBooking, MONDAY } from "../support";

const slot = at(`${MONDAY}T10:00:00+03:00`);

const cmd = (requestId: string) => ({
	resourceId: "master-1",
	clientId: "c-1",
	start: slot,
	durationMinutes: 60,
	requestId,
});

describe("заявка — повтор команды", () => {
	it("10 повторов с одним ключом дают одну запись и тот же id", async () => {
		const booking = makeBooking();

		const results = await Promise.all(
			Array.from({ length: 10 }, () => booking.book(cmd("same-key"))),
		);

		const ids = new Set(results.map((a) => a.id));
		expect(ids.size).toBe(1);
	});

	it("повтор не занимает второй слот", async () => {
		const booking = makeBooking();

		await booking.book(cmd("same-key"));
		await booking.book(cmd("same-key"));

		const slots = await booking.availability({
			resourceId: "master-1",
			durationMinutes: 60,
			stepMinutes: 60,
			from: at(`${MONDAY}T00:00:00+03:00`),
			to: at("2026-12-01T00:00:00+03:00"),
		});

		// 8 рабочих часов − 1 запись = 7
		expect(slots).toHaveLength(7);
	});

	it("разные ключи на один слот — второй получает SlotTakenError", async () => {
		const booking = makeBooking();

		await booking.book(cmd("k-1"));
		await expect(booking.book(cmd("k-2"))).rejects.toMatchObject({
			code: "SLOT_TAKEN",
		});
	});

	it("тот же ключ с другим clientId — ошибка, а не подмена записи", async () => {
		const booking = makeBooking();

		await booking.book(cmd("same-key"));
		await expect(
			booking.book({ ...cmd("same-key"), clientId: "another-client" }),
		).rejects.toMatchObject({ code: "REQUEST_ALREADY_USED" });
	});
});

describe("заявка — отмена", () => {
	it("повторная отмена не падает", async () => {
		const booking = makeBooking();
		const appointment = await booking.book(cmd("k-1"));

		await booking.cancel({ id: appointment.id });
		await expect(booking.cancel({ id: appointment.id })).resolves.toMatchObject({
			status: "cancelled",
		});
	});
});
