/**
 * Публичный вход пакета.
 *
 * Наружу: DTO и контракты приложения, ошибки, фасады и адаптеры.
 * Домен (`domain/`) не экспортируется, кроме состояния записи — его
 * восстанавливают авторы адаптеров.
 */
export type {
	Appointment,
	AppointmentStatus,
	AvailabilityQuery,
	BookCommand,
	CancelCommand,
	Period,
	Policies,
	PoliciesDto,
	ResourceConfig,
	ResourceDto,
	Slot,
} from "./application/dto";

export type {
	Booking,
	BookingConfig,
} from "./application/booking.contract";

export type {
	AppointmentBook,
	Placement,
} from "./application/appointment-book.feature";

export type { AppointmentState } from "./domain/appointment.aggregate";

export type { LocalTime, TimeRange, Weekday } from "./domain/types";

export {
	AppointmentNotFoundError,
	BookingError,
	PolicyViolationError,
	RequestAlreadyUsedError,
	SlotTakenError,
	UnknownResourceError,
} from "./contract/errors";
export type { BookingErrorCode } from "./contract/errors";

export { createBooking } from "./composition";
export { computeAvailability } from "./facade/compute-availability";
export type { AvailabilityInput } from "./facade/compute-availability";

export { memory } from "./infrastructure/memory.appointment-book";
export { postgres } from "./infrastructure/postgres.appointment-book";
export type { SqlLike } from "./infrastructure/postgres.appointment-book";
