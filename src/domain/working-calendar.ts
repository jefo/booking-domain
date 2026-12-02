import { subtractIntervals } from "./intervals";
import {
	addDays,
	instantsForWall,
	localDateKey,
	parseDateKey,
	parseLocalTime,
	weekdayOf,
} from "./timezone";
import type { Interval, ResourceSchedule } from "./types";

function wallOn(dateKey: string, time: string) {
	const { year, month, day } = parseDateKey(dateKey);
	const { hour, minute } = parseLocalTime(time);
	return { year, month, day, hour, minute };
}

function instantFor(dateKey: string, time: string, timezone: string, edge: "start" | "end"): Date | null {
	const candidates = instantsForWall(wallOn(dateKey, time), timezone);
	if (candidates.length === 0) return null;
	return edge === "start" ? candidates[0]! : candidates[candidates.length - 1]!;
}

/**
 * Окна работы ресурса на конкретную локальную дату.
 * Диапазон, у которого конец не больше начала, трактуется как переход через полночь.
 */
export function windowsForDate(
	resource: ResourceSchedule,
	dateKey: string,
): Interval[] {
	const ranges = resource.hours[weekdayOf(dateKey)] ?? [];
	const windows: Interval[] = [];

	for (const [from, to] of ranges) {
		const wraps = parseLocalTime(to).hour * 60 + parseLocalTime(to).minute <=
			parseLocalTime(from).hour * 60 + parseLocalTime(from).minute;
		const endKey = wraps ? addDays(dateKey, 1) : dateKey;

		const start = instantFor(dateKey, from, resource.timezone, "start");
		const end = instantFor(endKey, to, resource.timezone, "end");
		if (!start || !end || end.getTime() <= start.getTime()) continue;

		windows.push({ start, end });
	}

	const breaks: Interval[] = [];
	for (const [from, to] of resource.breaks) {
		const start = instantFor(dateKey, from, resource.timezone, "start");
		const end = instantFor(dateKey, to, resource.timezone, "end");
		if (start && end && end.getTime() > start.getTime()) {
			breaks.push({ start, end });
		}
	}

	return subtractIntervals(windows, breaks);
}

/** Помещается ли слот целиком в одно окно работы ресурса. */
export function fitsWorkingHours(
	resource: ResourceSchedule,
	slot: Interval,
): boolean {
	const windows = windowsForDate(
		resource,
		localDateKey(slot.start, resource.timezone),
	);
	return windows.some(
		(window) =>
			window.start.getTime() <= slot.start.getTime() &&
			window.end.getTime() >= slot.end.getTime(),
	);
}
