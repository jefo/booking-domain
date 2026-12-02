import { defineFeature, port, type FeaturePorts } from "@sotajs/core";

import type { AppointmentState } from "../domain/appointment.aggregate";
import type { Period } from "./dto";

/** Исход размещения записи — бизнес-язык, а не технические статусы. */
export type Placement =
	| { status: "placed"; appointment: AppointmentState }
	| { status: "already-placed"; appointment: AppointmentState }
	| { status: "slot-taken" }
	| { status: "request-used" };

/**
 * AppointmentBook — книга записей. Порт приложения, а не «хранилище».
 *
 * `place` — атомарное действие: две конкурентные записи на одно время
 * не могут обе оказаться в книге.
 */
export const AppointmentBookFeature = defineFeature({
	place: port<(input: { appointment: AppointmentState }) => Placement>(),
	release: port<(input: { appointmentId: string }) => void>(),
	appointment: port<
		(input: { appointmentId: string }) => AppointmentState | null
	>(),
	appointmentForRequest: port<
		(input: {
			resourceId: string;
			requestId: string;
		}) => AppointmentState | null
	>(),
	appointmentsOf: port<
		(input: {
			resourceId: string;
			period: Period;
		}) => AppointmentState[]
	>(),
});

/** Готовый набор функций книги — то, что отдают memory()/postgres(). */
export type AppointmentBook = FeaturePorts<typeof AppointmentBookFeature>;
