/**
 * Публичный каталог ошибок. Доменные ошибки (`domain/errors.ts`) сюда не
 * протекают: фасад переводит их через `mapping/errors.ts`.
 */

export type BookingErrorCode =
	| "SLOT_TAKEN"
	| "APPOINTMENT_NOT_FOUND"
	| "UNKNOWN_RESOURCE"
	| "POLICY_VIOLATION"
	| "REQUEST_ALREADY_USED"
	| "INVALID_INPUT";

/** Базовый класс. Ловить по `code`, а не по тексту сообщения. */
export class BookingError extends Error {
	constructor(
		readonly code: BookingErrorCode,
		message: string,
		readonly details?: Record<string, unknown>,
	) {
		super(message);
		this.name = new.target.name;
	}
}

/** Интервал уже занят. Ожидаемая ошибка, не сбой. */
export class SlotTakenError extends BookingError {
	constructor(
		readonly resourceId: string,
		readonly start: Date,
	) {
		super("SLOT_TAKEN", `Slot on resource "${resourceId}" is already taken`, {
			resourceId,
			start: start.toISOString(),
		});
	}
}

export class AppointmentNotFoundError extends BookingError {
	constructor(readonly appointmentId: string) {
		super("APPOINTMENT_NOT_FOUND", `Appointment "${appointmentId}" not found`, {
			appointmentId,
		});
	}
}

export class UnknownResourceError extends BookingError {
	constructor(readonly resourceId: string) {
		super("UNKNOWN_RESOURCE", `Resource "${resourceId}" is not configured`, {
			resourceId,
		});
	}
}

export class PolicyViolationError extends BookingError {
	constructor(
		readonly reason:
			| "past"
			| "min-notice"
			| "max-advance"
			| "outside-working-hours"
			| "break",
		message: string,
	) {
		super("POLICY_VIOLATION", message, { reason });
	}
}

/** Заявка уже использована другим клиентом. Не подменяем запись. */
export class RequestAlreadyUsedError extends BookingError {
	constructor(readonly requestId: string) {
		super(
			"REQUEST_ALREADY_USED",
			`Request "${requestId}" was already used by another client`,
			{ requestId },
		);
	}
}
