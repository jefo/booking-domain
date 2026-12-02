import type { PolicyReason } from "./errors";
import type { AvailabilityPolicy, Interval } from "./types";
import { NO_POLICY } from "./types";

export interface PolicyInput {
	minNoticeMinutes?: number;
	maxAdvanceDays?: number;
	bufferBeforeMinutes?: number;
	bufferAfterMinutes?: number;
}

export function normalizePolicy(input?: PolicyInput): AvailabilityPolicy {
	if (!input) return NO_POLICY;

	return {
		minNoticeMinutes: Math.max(0, input.minNoticeMinutes ?? 0),
		maxAdvanceMinutes:
			input.maxAdvanceDays === undefined
				? null
				: Math.max(0, input.maxAdvanceDays) * 24 * 60,
		bufferBeforeMinutes: Math.max(0, input.bufferBeforeMinutes ?? 0),
		bufferAfterMinutes: Math.max(0, input.bufferAfterMinutes ?? 0),
	};
}

/** Причина, по которой старт недопустим по времени. `null` — допустим. */
export function policyReason(
	slot: Interval,
	policy: AvailabilityPolicy,
	now: Date,
): PolicyReason | null {
	const startMs = slot.start.getTime();
	const nowMs = now.getTime();

	if (startMs < nowMs) return "past";
	if (startMs < nowMs + policy.minNoticeMinutes * 60_000) return "min-notice";
	if (
		policy.maxAdvanceMinutes !== null &&
		startMs > nowMs + policy.maxAdvanceMinutes * 60_000
	) {
		return "max-advance";
	}
	return null;
}

/** Расширяет занятость на буферы вокруг существующих записей. */
export function withBuffers(
	busy: readonly Interval[],
	policy: AvailabilityPolicy,
): Interval[] {
	const before = policy.bufferBeforeMinutes * 60_000;
	const after = policy.bufferAfterMinutes * 60_000;

	return busy.map((interval) => ({
		start: new Date(interval.start.getTime() - before),
		end: new Date(interval.end.getTime() + after),
	}));
}
