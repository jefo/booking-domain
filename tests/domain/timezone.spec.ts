import { describe, expect, it } from "bun:test";
import { computeAvailability } from "../../src";
import { at, availabilityInput, BERLIN, localHour, MONDAY } from "../support";

describe("timezone — Instant, а не локальное время", () => {
	it("один и тот же слот — один и тот же момент времени", () => {
		const slots = computeAvailability(availabilityInput());

		// 09:00 MSK == 06:00 UTC
		expect(slots[0]?.start.toISOString()).toBe("2026-11-30T06:00:00.000Z");
		expect(localHour(slots[0]!.start, "Europe/Moscow")).toBe(9);
	});
});

describe("timezone — переходы на летнее время", () => {
	it("spring forward: несуществующего локального часа нет в ответе", () => {
		const slots = computeAvailability(
			availabilityInput({
				defaultTimezone: BERLIN,
				resource: {
					id: "master-1",
					timezone: BERLIN,
					hours: { sun: [["00:00", "06:00"]] },
				},
				from: at("2026-03-29T00:00:00+01:00"),
				to: at("2026-03-30T00:00:00+02:00"),
				now: at("2026-03-28T00:00:00+01:00"),
			}),
		);

		// 00, 01, [02 не существует], 03, 04, 05
		expect(slots).toHaveLength(5);
		expect(slots.some((x) => localHour(x.start, BERLIN) === 2)).toBe(false);
	});

	it("fall back: неоднозначный час даёт два разных момента", () => {
		const slots = computeAvailability(
			availabilityInput({
				defaultTimezone: BERLIN,
				resource: {
					id: "master-1",
					timezone: BERLIN,
					hours: { sun: [["00:00", "06:00"]] },
				},
				from: at("2026-10-25T00:00:00+02:00"),
				to: at("2026-10-26T00:00:00+01:00"),
				now: at("2026-10-24T00:00:00+02:00"),
			}),
		);

		// 00, 01, 02(+02:00), 02(+01:00), 03, 04, 05
		expect(slots).toHaveLength(7);
		const atTwo = slots.filter((x) => localHour(x.start, BERLIN) === 2);
		expect(atTwo).toHaveLength(2);
		expect(atTwo[1]!.start.getTime() - atTwo[0]!.start.getTime()).toBe(3_600_000);
	});
});

describe("timezone — политики считаются от now, а не от локальной даты", () => {
	it("min notice работает на границе суток", () => {
		const slots = computeAvailability(
			availabilityInput({
				now: at(`${MONDAY}T23:30:00+03:00`),
				policies: { minNoticeMinutes: 60 },
			}),
		);

		// next day 00:30 MSK — раньше, чем 10:00, значит все слоты 30 ноября отсечены
		expect(slots).toHaveLength(0);
	});
});
