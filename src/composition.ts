import { defineCore } from "@sotajs/core";

import { bookAppointmentCommand } from "./application/book-appointment.command";
import type {
	Booking,
	BookingConfig,
} from "./application/booking.contract";
import { BookingFeature } from "./application/booking.feature";
import { cancelAppointmentCommand } from "./application/cancel-appointment.command";
import { getAvailabilityQuery } from "./application/get-availability.query";
import { toPublicAppointment, toPublicError } from "./facade/mapping";
import { BookingAdapter } from "./infrastructure/adapters/booking.adapter";

/**
 * Composition Root. `defineFeature` возвращает сам объект портов,
 * поэтому ядро собирается напрямую из `BookingFeature`.
 *
 * SotaJS использует один DI-store на процесс: один инстанс SDK на процесс.
 * Повторный `createBooking()` перепривязывает порты.
 */
const core = defineCore({ booking: BookingFeature });

export function createBooking(config: BookingConfig): Booking {
	const adapter = new BookingAdapter({
		appointmentBook: config.appointmentBook,
		resources: config.resources,
		defaultTimezone: config.timezone,
		policies: config.policies,
		clock: config.clock,
	});

	core.bind({ booking: adapter });
	core.validate();

	return {
		availability: getAvailabilityQuery,

		book: async (command) => {
			try {
				return toPublicAppointment(await bookAppointmentCommand(command));
			} catch (error) {
				throw toPublicError(error);
			}
		},

		cancel: async (command) => {
			try {
				return toPublicAppointment(
					await cancelAppointmentCommand(command),
				);
			} catch (error) {
				throw toPublicError(error);
			}
		},

		dispose: () => core.dispose(),
	};
}
