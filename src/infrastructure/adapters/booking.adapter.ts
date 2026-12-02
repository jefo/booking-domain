import type { FeaturePorts } from "@sotajs/core";

import type {
	AppointmentState,
} from "../../domain/appointment.aggregate";
import type {
	AppointmentBook,
	Placement,
} from "../../application/appointment-book.feature";
import type { BookingFeature } from "../../application/booking.feature";
import type {
	Period,
	Policies,
	PoliciesDto,
	ResourceConfig,
	ResourceDto,
} from "../../application/dto";

export interface BookingAdapterOptions {
	appointmentBook: AppointmentBook;
	resources: ResourceConfig[];
	defaultTimezone: string;
	policies?: Policies;
	clock?: () => Date;
}

/**
 * Адаптер фичи `booking`: реализует контракт на языке предметной области
 * поверх книги записей и конфигурации ресурсов.
 */
export class BookingAdapter implements FeaturePorts<typeof BookingFeature> {
	private readonly resources: Map<string, ResourceDto>;

	constructor(private readonly options: BookingAdapterOptions) {
		this.resources = new Map(
			options.resources.map((resource) => [
				resource.id,
				{
					id: resource.id,
					timezone: resource.timezone ?? options.defaultTimezone,
					hours: resource.hours,
					breaks: resource.breaks ?? [],
				},
			]),
		);
	}

	async placeAppointment(input: {
		appointment: AppointmentState;
	}): Promise<Placement> {
		return this.options.appointmentBook.place(input);
	}

	async releaseAppointment(input: { appointmentId: string }): Promise<void> {
		return this.options.appointmentBook.release(input);
	}

	async appointment(input: {
		appointmentId: string;
	}): Promise<AppointmentState | null> {
		return this.options.appointmentBook.appointment(input);
	}

	async appointmentForRequest(input: {
		resourceId: string;
		requestId: string;
	}): Promise<AppointmentState | null> {
		return this.options.appointmentBook.appointmentForRequest(input);
	}

	async appointmentsOf(input: {
		resourceId: string;
		period: Period;
	}): Promise<AppointmentState[]> {
		return this.options.appointmentBook.appointmentsOf(input);
	}

	async resource(input: {
		resourceId: string;
	}): Promise<ResourceDto | null> {
		return this.resources.get(input.resourceId) ?? null;
	}

	async bookingRules(): Promise<PoliciesDto> {
		return this.options.policies ?? {};
	}

	async now(): Promise<Date> {
		const clock = this.options.clock ?? (() => new Date());
		return clock();
	}

	async newAppointmentId(): Promise<string> {
		return crypto.randomUUID();
	}
}
