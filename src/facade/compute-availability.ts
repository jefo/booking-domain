/**
 * Публичная чистая функция доступности — НЕ бизнес-логика.
 *
 * Логика — `computeSlots` в `domain/availability.ts`. Здесь только перевод
 * DTO в доменные типы и обратно. Порты и часы не нужны.
 */
import { computeSlots } from "../domain/availability";
import { normalizePolicy } from "../domain/policy";
import type { Policies, ResourceConfig, Slot } from "../application/dto";

export interface AvailabilityInput {
	resource: ResourceConfig;
	defaultTimezone: string;
	durationMinutes: number;
	from: Date;
	to: Date;
	stepMinutes: number;
	policies: Policies;
	busy: readonly { start: Date; end: Date }[];
	now: Date;
}

export function computeAvailability(input: AvailabilityInput): Slot[] {
	const resource = {
		id: input.resource.id,
		timezone: input.resource.timezone ?? input.defaultTimezone,
		hours: input.resource.hours,
		breaks: input.resource.breaks ?? [],
	};

	return computeSlots({
		resource,
		durationMinutes: input.durationMinutes,
		from: input.from,
		to: input.to,
		stepMinutes: input.stepMinutes,
		policy: normalizePolicy(input.policies),
		busy: input.busy,
		now: input.now,
	});
}
