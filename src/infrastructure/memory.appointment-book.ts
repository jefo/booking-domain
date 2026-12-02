import type { AppointmentState } from "../domain/appointment.aggregate";
import type {
	AppointmentBook,
	Placement,
} from "../application/appointment-book.feature";
import type { Period } from "../application/dto";
import { overlaps } from "../shared/interval";

/**
 * Книга записей в памяти. Тесты, демо, локальная разработка.
 *
 * `place` синхронен внутри процесса, поэтому гонок в одном рантайме нет.
 * Между процессами это НЕ гарантия — используйте postgres().
 */
export function memory(): AppointmentBook {
	const byId = new Map<string, AppointmentState>();
	const byRequest = new Map<string, string>();
	const byResource = new Map<string, Set<string>>();

	const requestKey = (resourceId: string, requestId: string): string =>
		`${resourceId}\u0000${requestId}`;

	const planned = (resourceId: string, period: Period): AppointmentState[] => {
		const result: AppointmentState[] = [];
		const fromMs = period.from.getTime();
		const toMs = period.to.getTime();

		for (const id of byResource.get(resourceId) ?? []) {
			const appointment = byId.get(id);
			if (!appointment) continue;
			if (
				appointment.start.getTime() < toMs &&
				appointment.end.getTime() > fromMs
			) {
				result.push(appointment);
			}
		}

		return result;
	};

	return {
		place(input: { appointment: AppointmentState }): Promise<Placement> {
			const { appointment } = input;
			const key = requestKey(appointment.resourceId, appointment.requestId);

			const existingId = byRequest.get(key);
			if (existingId) {
				const existing = byId.get(existingId);
				if (!existing || existing.clientId !== appointment.clientId) {
					return Promise.resolve({ status: "request-used" });
				}
				return Promise.resolve({
					status: "already-placed",
					appointment: existing,
				});
			}

			for (const other of planned(appointment.resourceId, {
				from: appointment.start,
				to: appointment.end,
			})) {
				if (other.status !== "confirmed") continue;
				if (overlaps(other, appointment)) {
					return Promise.resolve({ status: "slot-taken" });
				}
			}

			byId.set(appointment.id, appointment);
			byRequest.set(key, appointment.id);

			const ids = byResource.get(appointment.resourceId) ?? new Set<string>();
			ids.add(appointment.id);
			byResource.set(appointment.resourceId, ids);

			return Promise.resolve({ status: "placed", appointment });
		},

		async release(input) {
			const found = byId.get(input.appointmentId);
			if (found) {
				byId.set(input.appointmentId, { ...found, status: "cancelled" });
			}
		},

		async appointment(input) {
			return byId.get(input.appointmentId) ?? null;
		},

		async appointmentForRequest(input) {
			const id = byRequest.get(
				requestKey(input.resourceId, input.requestId),
			);
			return id ? (byId.get(id) ?? null) : null;
		},

		async appointmentsOf(input) {
			return planned(input.resourceId, input.period);
		},
	};
}
