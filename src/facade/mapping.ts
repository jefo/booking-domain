/** Оркестрация: домен → публичный DTO, доменные ошибки → публичный каталог. */
import type { Appointment as PublicAppointment } from "../application/dto";
import {
	AppointmentNotFoundError,
	BookingError,
	PolicyViolationError,
	RequestAlreadyUsedError,
	SlotTakenError,
	UnknownResourceError,
} from "../contract/errors";
import type { AppointmentState } from "../domain/appointment.aggregate";
import {
	AppointmentMissing,
	DomainError,
	InvalidCommand,
	PolicyViolation,
	RequestAlreadyUsed,
	SlotConflictError,
	UnknownResource,
} from "../domain/errors";

export function toPublicAppointment(
	state: AppointmentState,
): PublicAppointment {
	return {
		id: state.id,
		resourceId: state.resourceId,
		clientId: state.clientId,
		start: state.start,
		end: state.end,
		status: state.status,
	};
}

export function toPublicError(error: unknown): unknown {
	if (!(error instanceof DomainError)) return error;

	if (error instanceof SlotConflictError) {
		return new SlotTakenError(error.resourceId, error.start);
	}
	if (error instanceof PolicyViolation) {
		return new PolicyViolationError(error.reason, error.message);
	}
	if (error instanceof AppointmentMissing) {
		return new AppointmentNotFoundError(error.appointmentId);
	}
	if (error instanceof UnknownResource) {
		return new UnknownResourceError(error.resourceId);
	}
	if (error instanceof RequestAlreadyUsed) {
		return new RequestAlreadyUsedError(error.requestId);
	}
	if (error instanceof InvalidCommand) {
		return new BookingError("INVALID_INPUT", error.message);
	}
	return error;
}
