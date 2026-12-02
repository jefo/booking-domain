import type { Weekday } from "./types";

/**
 * Работа с таймзонами без зависимости от Temporal.
 * Всё, что нужно домену: перевести локальное настенное время в Instant
 * и обратно, корректно переживая переходы на летнее время.
 */

interface WallParts {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
	let f = formatters.get(timeZone);
	if (!f) {
		f = new Intl.DateTimeFormat("en-GB", {
			timeZone,
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			second: "2-digit",
		});
		formatters.set(timeZone, f);
	}
	return f;
}

export function wallParts(instant: Date, timeZone: string): WallParts {
	const parts = formatter(timeZone).formatToParts(instant);
	const pick = (type: Intl.DateTimeFormatPartTypes): number =>
		Number(parts.find((p) => p.type === type)?.value ?? "0");

	return {
		year: pick("year"),
		month: pick("month"),
		day: pick("day"),
		hour: pick("hour"),
		minute: pick("minute"),
		second: pick("second"),
	};
}

/** Смещение зоны в миллисекундах для конкретного момента. */
export function offsetMsAt(instant: Date, timeZone: string): number {
	const w = wallParts(instant, timeZone);
	const asUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);
	return asUtc - instant.getTime();
}

/**
 * Все Instant, соответствующие локальному настенному времени.
 * 1 — обычный случай, 0 — несуществующее время (spring forward),
 * 2 — неоднозначное (fall back).
 */
export function instantsForWall(
	wall: Omit<WallParts, "second">,
	timeZone: string,
): Date[] {
	const base = Date.UTC(
		wall.year,
		wall.month - 1,
		wall.day,
		wall.hour,
		wall.minute,
	);
	const found = new Set<number>();

	// Смещение может отличаться до и после перехода, поэтому пробуем три точки.
	for (const delta of [-86_400_000, 0, 86_400_000]) {
		const offset = offsetMsAt(new Date(base + delta), timeZone);
		const candidate = base - offset;
		const w = wallParts(new Date(candidate), timeZone);
		if (
			w.year === wall.year &&
			w.month === wall.month &&
			w.day === wall.day &&
			w.hour === wall.hour &&
			w.minute === wall.minute
		) {
			found.add(candidate);
		}
	}

	return [...found].sort((a, b) => a - b).map((ms) => new Date(ms));
}

export function localDateKey(instant: Date, timeZone: string): string {
	const w = wallParts(instant, timeZone);
	return `${pad(w.year, 4)}-${pad(w.month)}-${pad(w.day)}`;
}

export function parseDateKey(key: string): {
	year: number;
	month: number;
	day: number;
} {
	const [year, month, day] = key.split("-").map(Number);
	return { year: year!, month: month!, day: day! };
}

export function parseLocalTime(time: string): { hour: number; minute: number } {
	const [hour, minute] = time.split(":").map(Number);
	return { hour: hour!, minute: minute! };
}

export function addDays(key: string, days: number): string {
	const { year, month, day } = parseDateKey(key);
	const d = new Date(Date.UTC(year, month - 1, day + days));
	return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

const WEEKDAYS: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

export function weekdayOf(key: string): Weekday {
	const { year, month, day } = parseDateKey(key);
	return WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]!;
}

function pad(value: number, width = 2): string {
	return String(value).padStart(width, "0");
}
