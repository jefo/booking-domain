export type PolicyReason =
	| "past"
	| "min-notice"
	| "max-advance"
	| "outside-working-hours"
	| "break";

/** Ошибки ядра. Наружу не выходят — фасад переводит их в публичный каталог. */
export class DomainError extends Error {
	constructor(message: string) {
		super(message);
		this.name = new.target.name;
	}
}

export class SlotConflictError extends DomainError {
	constructor(
		readonly resourceId: string,
		readonly start: Date,
	) {
		super(`Slot on resource "${resourceId}" conflicts with an existing appointment`);
	}
}

export class PolicyViolation extends DomainError {
	constructor(
		readonly reason: PolicyReason,
		message: string,
	) {
		super(message);
	}
}

export class AppointmentMissing extends DomainError {
	constructor(readonly appointmentId: string) {
		super(`Appointment "${appointmentId}" not found`);
	}
}

export class UnknownResource extends DomainError {
	constructor(readonly resourceId: string) {
		super(`Resource "${resourceId}" is not configured`);
	}
}

export class RequestAlreadyUsed extends DomainError {
	constructor(readonly requestId: string) {
		super(`Request "${requestId}" was already used by another client`);
	}
}

export class InvalidCommand extends DomainError {}
