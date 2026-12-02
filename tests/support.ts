import { createBooking, memory } from "../src";
import type { AvailabilityInput, Booking, BookingConfig } from "../src";

export const MSK = "Europe/Moscow";
export const BERLIN = "Europe/Berlin";

export const at = (iso: string): Date => new Date(iso);

/** Базовые рабочие часы: Пн 09:00–17:00 (MSK). */
export const baseHours = { mon: [["09:00", "17:00"]] as [string, string][] };

export function makeBooking(overrides: Partial<BookingConfig> = {}): Booking {
	return createBooking({
		appointmentBook: memory(),
		timezone: MSK,
		resources: [{ id: "master-1", hours: baseHours }],
		clock: () => at("2026-11-29T00:00:00+03:00"),
		...overrides,
	});
}

export function availabilityInput(
	overrides: Partial<AvailabilityInput> = {},
): AvailabilityInput {
	return {
		resource: { id: "master-1", hours: baseHours },
		defaultTimezone: MSK,
		durationMinutes: 60,
		from: at("2026-11-30T00:00:00+03:00"),
		to: at("2026-12-01T00:00:00+03:00"),
		stepMinutes: 60,
		policies: {},
		busy: [],
		now: at("2026-11-29T00:00:00+03:00"),
		...overrides,
	};
}

/** Локальный час в таймзоне — для проверок DST без доверия к реализации. */
export function localHour(date: Date, timeZone: string): number {
	return Number(
		new Intl.DateTimeFormat("en-GB", {
			timeZone,
			hour: "2-digit",
			hourCycle: "h23",
		}).format(date),
	);
}

/** 2026-11-30 — понедельник. */
export const MONDAY = "2026-11-30";
