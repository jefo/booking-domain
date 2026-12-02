import { createAggregate, type IDomainEvent } from "@sotajs/core";
import { z } from "zod";

/** Доменное событие: запись отменена. */
export class AppointmentCancelled implements IDomainEvent {
	constructor(
		public readonly aggregateId: string,
		public readonly timestamp: Date = new Date(),
	) {}
}

const AppointmentSchema = z
	.object({
		id: z.string().min(1),
		resourceId: z.string().min(1),
		clientId: z.string().min(1),
		start: z.date(),
		end: z.date(),
		status: z.enum(["confirmed", "cancelled"]),
		/** Заявка, по которой сделана запись. */
		requestId: z.string().min(1),
	})
	.refine((state) => state.end.getTime() > state.start.getTime(), {
		message: "Appointment end must be after start",
	});

export type AppointmentState = z.infer<typeof AppointmentSchema>;

/**
 * Запись — агрегат и транзакционная граница.
 * Состояние меняется только через действия, инварианты — в схеме.
 */
export const Appointment = createAggregate({
	name: "Appointment",
	schema: AppointmentSchema,
	invariants: [
		(state: AppointmentState) => {
			if (state.status === "cancelled" && state.end.getTime() <= state.start.getTime()) {
				throw new Error("Cancelled appointment must still have a valid interval");
			}
		},
	],
	actions: {
		cancel(state: AppointmentState): { event: AppointmentCancelled } {
			if (state.status === "cancelled") {
				throw new Error("Appointment is already cancelled");
			}
			state.status = "cancelled";
			return { event: new AppointmentCancelled(state.id) };
		},
	},
	computed: {
		durationMinutes: (state: AppointmentState) =>
			(state.end.getTime() - state.start.getTime()) / 60_000,
		isCancelled: (state: AppointmentState) => state.status === "cancelled",
	},
});

export type Appointment = ReturnType<typeof Appointment.create>;
