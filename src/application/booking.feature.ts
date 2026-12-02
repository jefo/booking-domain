import { defineFeature, port, type FeaturePorts } from "@sotajs/core";

import type { AppointmentState } from "../domain/appointment.aggregate";
import type { Placement } from "./appointment-book.feature";
import type { Period, PoliciesDto, ResourceDto } from "./dto";

/**
 * Контракт приложения на языке предметной области.
 *
 * `defineFeature` возвращает сам объект портов (плюс не-enumerable `use()`),
 * поэтому отдельная фабрика не нужна.
 */
export const BookingFeature = defineFeature({
	// Запись
	placeAppointment: port<
		(input: { appointment: AppointmentState }) => Placement
	>(),
	releaseAppointment: port<(input: { appointmentId: string }) => void>(),

	// Чтение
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

	// Правила и ресурсы
	resource: port<(input: { resourceId: string }) => ResourceDto | null>(),
	bookingRules: port<() => PoliciesDto>(),

	// Время и идентификаторы
	now: port<() => Date>(),
	newAppointmentId: port<() => string>(),
});

export type BookingPorts = typeof BookingFeature;
export type BookingDeps = FeaturePorts<BookingPorts>;
