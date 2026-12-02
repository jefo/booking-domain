import { describe, expect, it } from "bun:test";
import { computeAvailability } from "../../src";
import { at, availabilityInput, MONDAY } from "../support";

describe("availability — базовые правила", () => {
	it("пустой календарь заполняет рабочие часы", () => {
		const slots = computeAvailability(availabilityInput());

		expect(slots).toHaveLength(8);
		expect(slots[0]?.start.toISOString()).toBe("2026-11-30T06:00:00.000Z"); // 09:00 MSK
		expect(slots.at(-1)?.end.toISOString()).toBe("2026-11-30T14:00:00.000Z"); // 17:00 MSK
	});

	it("интервалы полуоткрытые: занято [09:00,10:00) — 10:00 свободно", () => {
		const slots = computeAvailability(
			availabilityInput({
				busy: [
					{
						start: at(`${MONDAY}T09:00:00+03:00`),
						end: at(`${MONDAY}T10:00:00+03:00`),
					},
				],
			}),
		);

		expect(slots).toHaveLength(7);
		expect(slots[0]?.start.toISOString()).toBe("2026-11-30T07:00:00.000Z"); // 10:00 MSK
		expect(slots.map((x) => x.start.toISOString())).not.toContain(
			"2026-11-30T06:00:00.000Z",
		); // 09:00 MSK занято
	});

	it("точное пересечение исключает слот", () => {
		const slots = computeAvailability(
			availabilityInput({
				busy: [
					{
						start: at(`${MONDAY}T10:00:00+03:00`),
						end: at(`${MONDAY}T11:00:00+03:00`),
					},
				],
			}),
		);

		expect(slots).toHaveLength(7);
		expect(slots.map((x) => x.start.toISOString())).not.toContain(
			"2026-11-30T07:00:00.000Z",
		); // 10:00 MSK
	});

	it("частичное пересечение исключает оба затронутых слота", () => {
		const slots = computeAvailability(
			availabilityInput({
				busy: [
					{
						start: at(`${MONDAY}T10:30:00+03:00`),
						end: at(`${MONDAY}T11:30:00+03:00`),
					},
				],
			}),
		);

		const starts = slots.map((x) => x.start.toISOString());
		expect(slots).toHaveLength(6);
		expect(starts).not.toContain("2026-11-30T07:00:00.000Z"); // 10:00 MSK
		expect(starts).not.toContain("2026-11-30T08:00:00.000Z"); // 11:00 MSK
		expect(starts).toContain("2026-11-30T06:00:00.000Z"); // 09:00 MSK
		expect(starts).toContain("2026-11-30T09:00:00.000Z"); // 12:00 MSK
	});
});

describe("availability — длительность и сетка", () => {
	it("слот попадает в ответ, только если услуга целиком помещается в окно", () => {
		const slots = computeAvailability(
			availabilityInput({ durationMinutes: 90 }),
		);

		expect(slots).toHaveLength(7); // 09:00..15:00, 16:00 уже не влезает
		expect(slots.at(-1)?.start.toISOString()).toBe("2026-11-30T12:00:00.000Z"); // 15:00 MSK
	});

	it("длительность 45 и шаг 15 дают 30 стартов", () => {
		const slots = computeAvailability(
			availabilityInput({ durationMinutes: 45, stepMinutes: 15 }),
		);

		expect(slots).toHaveLength(30);
		expect(slots.at(-1)?.start.toISOString()).toBe("2026-11-30T13:15:00.000Z"); // 16:15 MSK
		expect(slots.at(-1)?.end.toISOString()).toBe("2026-11-30T14:00:00.000Z"); // 17:00 MSK
	});
});

describe("availability — расписание ресурса", () => {
	it("разные часы по дням недели", () => {
		const slots = computeAvailability(
			availabilityInput({
				resource: {
					id: "master-1",
					hours: {
						mon: [["09:00", "17:00"]],
						sat: [["10:00", "14:00"]],
					},
				},
				from: at("2026-11-30T00:00:00+03:00"), // Пн
				to: at("2026-12-07T00:00:00+03:00"), // следующий Пн
			}),
		);

		expect(slots).toHaveLength(12); // Пн: 8, Сб: 4
	});

	it("перерыв вырезает слот", () => {
		const slots = computeAvailability(
			availabilityInput({
				resource: {
					id: "master-1",
					hours: { mon: [["09:00", "17:00"]] },
					breaks: [["13:00", "14:00"]],
				},
			}),
		);

		expect(slots).toHaveLength(7);
		expect(slots.map((x) => x.start.toISOString())).not.toContain(
			"2026-11-30T10:00:00.000Z",
		); // 13:00 MSK
	});
});

describe("availability — политики", () => {
	it("буфер расширяет занятость наружу", () => {
		const slots = computeAvailability(
			availabilityInput({
				policies: {
					bufferBeforeMinutes: 15,
					bufferAfterMinutes: 15,
				},
				busy: [
					{
						start: at(`${MONDAY}T10:00:00+03:00`),
						end: at(`${MONDAY}T11:00:00+03:00`),
					},
				],
			}),
		);

		// занятость становится [09:45, 11:15) → свободно с 12:00
		expect(slots).toHaveLength(5);
		expect(slots[0]?.start.toISOString()).toBe("2026-11-30T09:00:00.000Z"); // 12:00 MSK
	});

	it("min notice отсекает слишком близкие старты", () => {
		const slots = computeAvailability(
			availabilityInput({
				now: at(`${MONDAY}T08:30:00+03:00`),
				policies: { minNoticeMinutes: 60 },
			}),
		);

		expect(slots[0]?.start.toISOString()).toBe("2026-11-30T07:00:00.000Z"); // 10:00 MSK
		expect(slots).toHaveLength(7);
	});

	it("max advance отсекает слишком далёкие старты", () => {
		const slots = computeAvailability(
			availabilityInput({
				now: at(`${MONDAY}T08:00:00+03:00`),
				policies: { maxAdvanceDays: 1 },
				from: at("2026-11-30T00:00:00+03:00"),
				to: at("2026-12-03T00:00:00+03:00"),
			}),
		);

		expect(slots).toHaveLength(8); // только 30 ноября
		expect(slots.every((x) => x.start.toISOString().startsWith("2026-11-30"))).toBe(
			true,
		);
	});
});

describe("availability — границы модели", () => {
	it("окно через полночь: Пн 22:00–02:00", () => {
		const slots = computeAvailability(
			availabilityInput({
				resource: {
					id: "master-1",
					hours: { mon: [["22:00", "02:00"]] },
				},
				// Запрос должен покрывать ночную смену: старты позже полуночи
				// лежат вне [from, to), если to = 00:00.
				to: at("2026-12-01T04:00:00+03:00"),
			}),
		);

		expect(slots).toHaveLength(4); // 22, 23, 00, 01
		expect(slots.map((x) => x.start.toISOString())).toContain(
			"2026-11-30T19:00:00.000Z",
		); // 22:00 MSK
	});
});
