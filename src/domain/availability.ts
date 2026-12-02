import { overlaps } from "../shared/interval";
import { policyReason, withBuffers } from "./policy";
import { addDays, localDateKey } from "./timezone";
import type {
	AvailabilityPolicy,
	Interval,
	ResourceSchedule,
} from "./types";
import { windowsForDate } from "./working-calendar";

/**
 * Доменный сервис доступности. Здесь вся бизнес-логика: окна работы, буферы,
 * политики, шаг сетки, DST.
 *
 * Публичная `computeAvailability` (facade/) — только перевод DTO ↔ домен,
 * сама она ничего не решает.
 */
export interface ComputeSlotsInput {
	resource: ResourceSchedule;
	durationMinutes: number;
	from: Date;
	to: Date;
	stepMinutes: number;
	policy: AvailabilityPolicy;
	busy: readonly Interval[];
	now: Date;
}

/**
 * Чистая функция доступности. Возвращает старты в диапазоне [from, to).
 *
 * Шаг сетки идёт по реальному времени, а не по настенному: поэтому день
 * весеннего перехода даёт 23 часа слотов, а осеннего — 25.
 */
export function computeSlots(input: ComputeSlotsInput): Interval[] {
	const { resource, durationMinutes, stepMinutes, policy } = input;
	const durationMs = durationMinutes * 60_000;
	const stepMs = stepMinutes * 60_000;
	const blocked = withBuffers(input.busy, policy);

	const slots: Interval[] = [];
	const firstDay = localDateKey(input.from, resource.timezone);
	const lastDay = localDateKey(input.to, resource.timezone);

	for (
		let day = firstDay;
		day <= lastDay;
		day = addDays(day, 1)
	) {
		for (const window of windowsForDate(resource, day)) {
			for (
				let startMs = window.start.getTime();
				startMs + durationMs <= window.end.getTime();
				startMs += stepMs
			) {
				const slot: Interval = {
					start: new Date(startMs),
					end: new Date(startMs + durationMs),
				};

				if (
					slot.start.getTime() < input.from.getTime() ||
					slot.start.getTime() >= input.to.getTime()
				) {
					continue;
				}
				if (blocked.some((interval) => overlaps(slot, interval))) continue;
				if (policyReason(slot, policy, input.now) !== null) continue;

				slots.push(slot);
			}
		}
	}

	return slots;
}
