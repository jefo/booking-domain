/**
 * DTO уровня приложения: данные и команды.
 * Контракты зависимостей — функциональные порты в `*.feature.ts`.
 */
import type { TimeRange, Weekday } from "../domain/types";

export interface ResourceConfig {
	id: string;
	/** IANA-зона ресурса. По умолчанию — `BookingConfig.timezone`. */
	timezone?: string;
	/** Недельные часы работы: день → список интервалов. */
	hours: Partial<Record<Weekday, TimeRange[]>>;
	/** Ежедневные перерывы в зоне ресурса. */
	breaks?: TimeRange[];
}

/** Ресурс с уже разрешённой таймзоной — то, что отдаёт порт. */
export interface ResourceDto {
	id: string;
	timezone: string;
	hours: Partial<Record<Weekday, TimeRange[]>>;
	breaks: TimeRange[];
}

export interface Policies {
	minNoticeMinutes?: number;
	maxAdvanceDays?: number;
	bufferBeforeMinutes?: number;
	bufferAfterMinutes?: number;
}

export type PoliciesDto = Policies;

/** Период, за который запрашиваются записи. */
export interface Period {
	from: Date;
	to: Date;
}

export interface Slot {
	start: Date;
	end: Date;
}

export type AppointmentStatus = "confirmed" | "cancelled";

/** Публичный DTO записи. `requestId` наружу не отдаётся. */
export interface Appointment {
	id: string;
	resourceId: string;
	clientId: string;
	start: Date;
	end: Date;
	status: AppointmentStatus;
}

export interface AvailabilityQuery {
	resourceId: string;
	durationMinutes: number;
	from: Date;
	to: Date;
	/** Шаг сетки стартов. По умолчанию 15. */
	stepMinutes?: number;
}

export interface BookCommand {
	resourceId: string;
	clientId: string;
	start: Date;
	durationMinutes: number;
	/** Заявка. Повтор с тем же `requestId` возвращает ту же запись. */
	requestId: string;
}

export interface CancelCommand {
	id: string;
}
