import type { AppointmentState } from "../domain/appointment.aggregate";
import type {
	AppointmentBook,
	Placement,
} from "../application/appointment-book.feature";

/** Минимальная поверхность драйвера. Совместима с `Bun.SQL`. */
export interface SqlLike {
	unsafe(query: string, params?: unknown[]): Promise<unknown[]>;
}

type Row = Record<string, unknown>;

const RETRYABLE = new Set(["40P01", "40001"]); // deadlock, serialization failure
const MAX_ATTEMPTS = 6;

const sleep = (ms: number): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve, ms));

function rowToState(row: Row): AppointmentState {
	return {
		id: String(row["id"]),
		resourceId: String(row["resource_id"]),
		clientId: String(row["client_id"]),
		start: new Date(row["starts_at"] as string | Date),
		end: new Date(row["ends_at"] as string | Date),
		status: row["status"] === "cancelled" ? "cancelled" : "confirmed",
		requestId: String(row["request_id"]),
	};
}

function errorCode(error: unknown): string | undefined {
	const e = error as { code?: unknown; errno?: unknown } | null;
	// Bun.SQL: code = "ERR_POSTGRES_SERVER_ERROR", errno = SQLSTATE ("23505").
	const candidate = typeof e?.errno === "string" ? e.errno : e?.code;
	return typeof candidate === "string" ? candidate : undefined;
}

function resolveSql(connection: string | SqlLike): SqlLike {
	if (typeof connection !== "string") return connection;

	const ctor = (
		globalThis as unknown as {
			Bun?: { SQL?: new (url: string) => unknown };
		}
	).Bun?.SQL;

	if (typeof ctor !== "function") {
		throw new Error(
			"postgres(connectionString) requires Bun.SQL. On Node, pass an object " +
				'with { unsafe(query, params) } — for example a pg Pool wrapper.',
		);
	}

	return new ctor(connection) as SqlLike;
}

/**
 * Книга записей в Postgres.
 *
 * Гарантия против гонок — в схеме:
 *   EXCLUDE USING gist (resource_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&)
 *   WHERE status = 'confirmed'
 * Вставка сериализуется на ресурс через `pg_advisory_xact_lock`, иначе
 * массовые одновременные вставки в exclusion-индекс дают deadlock.
 *
 * Схема: `migrations/0001_init.sql`. Автоматически НЕ применяется.
 */
export function postgres(connection: string | SqlLike): AppointmentBook {
	const sql = resolveSql(connection);

	async function placeOnce(input: {
		appointment: AppointmentState;
	}): Promise<Placement> {
		const { appointment } = input;
		try {
			const rows = await sql.unsafe(
				`WITH advisory AS (
				   SELECT pg_advisory_xact_lock(hashtext('booking'), hashtext($1)) AS locked
				 )
				 INSERT INTO appointments
				   (id, resource_id, client_id, starts_at, ends_at, status, request_id)
				 SELECT $2, $3, $4, $5, $6, 'confirmed', $7
				 FROM advisory
				 RETURNING *`,
				[
					appointment.resourceId,
					appointment.id,
					appointment.resourceId,
					appointment.clientId,
					appointment.start,
					appointment.end,
					appointment.requestId,
				],
			);
			const row = rows[0] as Row | undefined;
			if (!row) throw new Error("INSERT returned no rows");
			return { status: "placed", appointment: rowToState(row) };
		} catch (error) {
			const code = errorCode(error);

			if (code === "23P01") return { status: "slot-taken" };

			if (code === "23505") {
				const rows = (await sql.unsafe(
					`SELECT * FROM appointments
					 WHERE resource_id = $1 AND request_id = $2`,
					[appointment.resourceId, appointment.requestId],
				)) as Row[];
				const row = rows[0];
				if (!row) return { status: "slot-taken" };
				if (String(row["client_id"]) !== appointment.clientId) {
					return { status: "request-used" };
				}
				return { status: "already-placed", appointment: rowToState(row) };
			}

			throw error;
		}
	}

	return {
		async place(input: {
			appointment: AppointmentState;
		}): Promise<Placement> {
			for (let attempt = 1; ; attempt++) {
				try {
					return await placeOnce(input);
				} catch (error) {
					const code = errorCode(error);
					if (
						code !== undefined &&
						RETRYABLE.has(code) &&
						attempt < MAX_ATTEMPTS
					) {
						await sleep(5 * attempt + Math.floor(Math.random() * 10));
						continue;
					}
					throw error;
				}
			}
		},

		async release(input) {
			await sql.unsafe(
				`UPDATE appointments SET status = 'cancelled'
				 WHERE id = $1 AND status = 'confirmed'`,
				[input.appointmentId],
			);
		},

		async appointment(input) {
			const rows = (await sql.unsafe(
				`SELECT * FROM appointments WHERE id = $1`,
				[input.appointmentId],
			)) as Row[];
			const row = rows[0];
			return row ? rowToState(row) : null;
		},

		async appointmentForRequest(input) {
			const rows = (await sql.unsafe(
				`SELECT * FROM appointments
				 WHERE resource_id = $1 AND request_id = $2`,
				[input.resourceId, input.requestId],
			)) as Row[];
			const row = rows[0];
			return row ? rowToState(row) : null;
		},

		async appointmentsOf(input) {
			const rows = (await sql.unsafe(
				`SELECT * FROM appointments
				 WHERE resource_id = $1
				   AND starts_at < $3
				   AND ends_at > $2`,
				[input.resourceId, input.period.from, input.period.to],
			)) as Row[];

			return rows.map(rowToState);
		},
	};
}
