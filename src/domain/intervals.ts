import { overlaps } from "../shared/interval";
import type { Interval } from "./types";

/** Вычитает из окон заблокированные интервалы. Границы полуоткрытые. */
export function subtractIntervals(
	windows: readonly Interval[],
	cuts: readonly Interval[],
): Interval[] {
	let result: Interval[] = [...windows];

	for (const cut of cuts) {
		const next: Interval[] = [];
		for (const window of result) {
			if (!overlaps(window, cut)) {
				next.push(window);
				continue;
			}
			if (window.start.getTime() < cut.start.getTime()) {
				next.push({ start: window.start, end: cut.start });
			}
			if (cut.end.getTime() < window.end.getTime()) {
				next.push({ start: cut.end, end: window.end });
			}
		}
		result = next;
	}

	return result;
}
