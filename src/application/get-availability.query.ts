import { computeSlots } from "../domain/availability";
import { UnknownResource } from "../domain/errors";
import { normalizePolicy } from "../domain/policy";
import { BookingFeature } from "./booking.feature";
import type { AvailabilityQuery, Slot } from "./dto";

/** Query: свободные старты. Ничего не меняет. */
export async function getAvailabilityQuery(
	query: AvailabilityQuery,
): Promise<Slot[]> {
	const { resource, appointmentsOf, bookingRules, now } =
		BookingFeature.use();

	const bookableResource = await resource({
		resourceId: query.resourceId,
	});
	if (!bookableResource) throw new UnknownResource(query.resourceId);

	const appointments = await appointmentsOf({
		resourceId: bookableResource.id,
		period: { from: query.from, to: query.to },
	});
	const occupied = appointments
		.filter((entry) => entry.status === "confirmed")
		.map((entry) => ({ start: entry.start, end: entry.end }));

	return computeSlots({
		resource: bookableResource,
		durationMinutes: query.durationMinutes,
		from: query.from,
		to: query.to,
		stepMinutes: query.stepMinutes ?? 15,
		policy: normalizePolicy(await bookingRules()),
		busy: occupied,
		now: await now(),
	});
}
