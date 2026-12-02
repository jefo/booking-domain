export type { Interval } from "../shared/interval";

export type Weekday = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";

/** Локальное время в таймзоне ресурса, "HH:mm". */
export type LocalTime = string;

/** Полуоткрытый интервал в локальном времени. */
export type TimeRange = [LocalTime, LocalTime];

/** Ресурс с уже разрешённой таймзоной. */
export interface ResourceSchedule {
	id: string;
	timezone: string;
	hours: Partial<Record<Weekday, TimeRange[]>>;
	breaks: TimeRange[];
}

/** Политика уже нормализована: все величины в минутах. */
export interface AvailabilityPolicy {
	minNoticeMinutes: number;
	maxAdvanceMinutes: number | null;
	bufferBeforeMinutes: number;
	bufferAfterMinutes: number;
}

export const NO_POLICY: AvailabilityPolicy = {
	minNoticeMinutes: 0,
	maxAdvanceMinutes: null,
	bufferBeforeMinutes: 0,
	bufferAfterMinutes: 0,
};
