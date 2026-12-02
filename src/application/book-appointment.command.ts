import { z } from "zod";

import { Appointment } from "../domain/appointment.aggregate";
import {
	PolicyViolation,
	RequestAlreadyUsed,
	SlotConflictError,
	UnknownResource,
} from "../domain/errors";
import { normalizePolicy, policyReason, withBuffers } from "../domain/policy";
import { fitsWorkingHours } from "../domain/working-calendar";
import { overlaps } from "../shared/interval";
import { BookingFeature } from "./booking.feature";
import type { BookCommand } from "./dto";
import type { AppointmentState } from "../domain/appointment.aggregate";

const BookAppointmentSchema = z.object({
	resourceId: z.string().min(1),
	clientId: z.string().min(1),
	start: z.date(),
	durationMinutes: z.number().positive(),
	requestId: z.string().min(1),
});

/**
 * Command: записать клиента.
 *
 * Восстанавливает агрегат «Запись», проверяет правила и размещает её
 * в книге записей ресурса.
 */
export async function bookAppointmentCommand(
	input: BookCommand,
): Promise<AppointmentState> {
	const command = BookAppointmentSchema.parse(input);

	const {
		placeAppointment,
		appointmentForRequest,
		appointmentsOf,
		resource,
		bookingRules,
		now,
		newAppointmentId,
	} = BookingFeature.use();

	const bookableResource = await resource({
		resourceId: command.resourceId,
	});
	if (!bookableResource) throw new UnknownResource(command.resourceId);

	const rules = normalizePolicy(await bookingRules());

	// Заявка уже исполнялась — возвращаем ту же запись.
	const alreadyPlaced = await appointmentForRequest({
		resourceId: command.resourceId,
		requestId: command.requestId,
	});
	if (alreadyPlaced) {
		if (alreadyPlaced.clientId !== command.clientId) {
			throw new RequestAlreadyUsed(command.requestId);
		}
		return alreadyPlaced;
	}

	const appointment = Appointment.create({
		id: await newAppointmentId(),
		resourceId: command.resourceId,
		clientId: command.clientId,
		start: command.start,
		end: new Date(command.start.getTime() + command.durationMinutes * 60_000),
		status: "confirmed",
		requestId: command.requestId,
	});

	const slot = {
		start: appointment.props.start,
		end: appointment.props.end,
	};

	if (!fitsWorkingHours(bookableResource, slot)) {
		throw new PolicyViolation(
			"outside-working-hours",
			`Slot does not fit working hours of resource "${bookableResource.id}"`,
		);
	}

	const reason = policyReason(slot, rules, await now());
	if (reason) {
		throw new PolicyViolation(reason, `Slot rejected by policy: ${reason}`);
	}

	const period = {
		from: new Date(slot.start.getTime() - rules.bufferBeforeMinutes * 60_000),
		to: new Date(slot.end.getTime() + rules.bufferAfterMinutes * 60_000),
	};
	const neighbours = await appointmentsOf({
		resourceId: bookableResource.id,
		period,
	});
	const occupied = withBuffers(
		neighbours
			.filter((entry) => entry.status === "confirmed")
			.map((entry) => ({ start: entry.start, end: entry.end })),
		rules,
	);
	if (occupied.some((interval) => overlaps(slot, interval))) {
		throw new SlotConflictError(bookableResource.id, slot.start);
	}

	const placement = await placeAppointment({
		appointment: appointment.props,
	});

	switch (placement.status) {
		case "placed":
		case "already-placed":
			return placement.appointment;
		case "slot-taken":
			throw new SlotConflictError(bookableResource.id, slot.start);
		case "request-used":
			throw new RequestAlreadyUsed(command.requestId);
		default:
			throw new Error(`Unhandled placement: ${String(placement)}`);
	}
}
