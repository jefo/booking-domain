import type { AppointmentBook } from "./appointment-book.feature";
import type {
	AvailabilityQuery,
	Appointment,
	BookCommand,
	CancelCommand,
	Policies,
	ResourceConfig,
	Slot,
} from "./dto";

/** Публичный контракт SDK: конфигурация и фасад. */
export interface BookingConfig {
	/** Книга записей: memory() или postgres(). */
	appointmentBook: AppointmentBook;
	/** IANA-зона по умолчанию для ресурсов без собственной. */
	timezone: string;
	resources: ResourceConfig[];
	policies?: Policies;
	/** Источник текущего времени. По умолчанию `() => new Date()`. */
	clock?: () => Date;
}

export interface Booking {
	availability(query: AvailabilityQuery): Promise<Slot[]>;
	book(command: BookCommand): Promise<Appointment>;
	cancel(command: CancelCommand): Promise<Appointment>;
	/** Освобождает порты инстанса в глобальном DI-store. */
	dispose(): Promise<void>;
}
