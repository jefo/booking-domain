import {
	Appointment,
	type AppointmentState,
} from "../domain/appointment.aggregate";
import { AppointmentMissing } from "../domain/errors";
import { BookingFeature } from "./booking.feature";

/** Command: освободить время записи. Идемпотентна. */
export async function cancelAppointmentCommand(input: {
	id: string;
}): Promise<AppointmentState> {
	const { appointment, releaseAppointment } = BookingFeature.use();

	const found = await appointment({ appointmentId: input.id });
	if (!found) throw new AppointmentMissing(input.id);

	const aggregate = Appointment.create(found);
	if (aggregate.props.status !== "cancelled") {
		aggregate.actions.cancel();
		await releaseAppointment({ appointmentId: aggregate.id });
	}

	aggregate.clearEvents();
	return aggregate.props;
}
