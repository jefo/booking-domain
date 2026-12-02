import { beforeEach, describe, expect, it } from "bun:test";
import type { AppointmentBook, AppointmentState, Placement } from "../../src";
import { at, MONDAY } from "../support";

const start = at(`${MONDAY}T10:00:00+03:00`);
const end = at(`${MONDAY}T11:00:00+03:00`);
const dayFrom = at(`${MONDAY}T00:00:00+03:00`);
const dayTo = at("2026-12-01T00:00:00+03:00");

function placed(result: Placement): AppointmentState {
	if (result.status !== "placed" && result.status !== "already-placed") {
		throw new Error(`unexpected placement: ${result.status}`);
	}
	return result.appointment;
}

export interface AppointmentBookContractOptions {
	/**
	 * Префикс идентификаторов ресурсов. Bun запускает файлы тестов
	 * параллельно, поэтому адаптеры в одной БД не должны пересекаться.
	 */
	resourcePrefix?: string;
}

const makeEntry =
	(prefix: string) =>
	(
		i: number,
		requestId = `request-${i}`,
		resourceId = `${prefix}1`,
	): AppointmentState => ({
		id: `${prefix}appt-${i}`,
		resourceId,
		clientId: "c-1",
		start,
		end,
		status: "confirmed",
		requestId,
	});

/**
 * Контракт книги записей. Один сьют гоняется против memory и postgres:
 * гарантия не должна зависеть от адаптера.
 */
export function describeAppointmentBookContract(
	name: string,
	make: () => Promise<{ book: AppointmentBook; reset: () => Promise<void> }>,
	options: AppointmentBookContractOptions = {},
): void {
	const prefix = options.resourcePrefix ?? "r_";
	const entry = makeEntry(prefix);
	const period = { from: dayFrom, to: dayTo };

	describe(`AppointmentBook — ${name}`, () => {
		let book!: AppointmentBook;
		let reset!: () => Promise<void>;

		beforeEach(async () => {
			({ book, reset } = await make());
			await reset();
		});

		it("20 одновременных заявок на одно время — размещена ровно одна", async () => {
			const results = await Promise.all(
				Array.from({ length: 20 }, (_, i) =>
					book.place({ appointment: entry(i) }),
				),
			);

			expect(results.filter((r) => r.status === "placed")).toHaveLength(1);
			expect(results.filter((r) => r.status === "slot-taken")).toHaveLength(
				19,
			);
		});

		it("повтор заявки возвращает ту же запись", async () => {
			const first = await book.place({ appointment: entry(1, "same") });
			const second = await book.place({ appointment: entry(2, "same") });

			expect(first.status).toBe("placed");
			expect(second.status).toBe("already-placed");
			expect(placed(second).id).toBe(placed(first).id);
			expect(
				await book.appointmentsOf({ resourceId: `${prefix}1`, period }),
			).toHaveLength(1);
		});

		it("заявка другого клиента не подменяет запись", async () => {
			await book.place({ appointment: entry(1, "same") });
			const result = await book.place({
				appointment: { ...entry(2, "same"), clientId: "intruder" },
			});

			expect(result.status).toBe("request-used");
		});

		it("освобождение записи меняет её состояние", async () => {
			const created = placed(await book.place({ appointment: entry(1) }));

			await book.release({ appointmentId: created.id });

			const found = await book.appointment({ appointmentId: created.id });
			expect(found?.status).toBe("cancelled");
		});

		it("освобождение идемпотентно", async () => {
			const created = placed(await book.place({ appointment: entry(1) }));

			await book.release({ appointmentId: created.id });
			await expect(
				book.release({ appointmentId: created.id }),
			).resolves.toBeUndefined();
		});

		it("ресурсы изолированы", async () => {
			const a = await book.place({
				appointment: entry(1, "k1", `${prefix}1`),
			});
			const b = await book.place({
				appointment: entry(2, "k2", `${prefix}2`),
			});

			expect(a.status).toBe("placed");
			expect(b.status).toBe("placed");
		});

		it("appointment находит запись по id", async () => {
			const created = placed(await book.place({ appointment: entry(1) }));

			const found = await book.appointment({ appointmentId: created.id });
			expect(found?.id).toBe(created.id);
		});

		it("appointmentForRequest находит запись по заявке", async () => {
			const created = placed(
				await book.place({ appointment: entry(1, "lookup") }),
			);

			const found = await book.appointmentForRequest({
				resourceId: `${prefix}1`,
				requestId: "lookup",
			});
			expect(found?.id).toBe(created.id);
			expect(
				await book.appointmentForRequest({
					resourceId: `${prefix}1`,
					requestId: "missing",
				}),
			).toBeNull();
		});
	});
}
