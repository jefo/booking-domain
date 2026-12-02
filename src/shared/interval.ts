/**
 * Технический примитив интервала. Не домен и не DTO:
 * используется и доменом, и адаптерами.
 */
export interface Interval {
	start: Date;
	end: Date;
}

/** Пересечение полуоткрытых интервалов: [a.start, a.end) и [b.start, b.end). */
export function overlaps(
	a: { start: Date; end: Date },
	b: { start: Date; end: Date },
): boolean {
	return (
		a.start.getTime() < b.end.getTime() &&
		a.end.getTime() > b.start.getTime()
	);
}
