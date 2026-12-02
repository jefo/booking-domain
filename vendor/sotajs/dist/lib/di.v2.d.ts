type PortFn = (...args: any[]) => any;
export type AdapterFn<T extends PortFn> = (...args: Parameters<T>) => Promise<ReturnType<T>>;
export type Port<T extends PortFn> = {
    symbol: symbol;
    T: T;
} & AdapterFn<T>;
export declare function createPort<T extends PortFn>(name?: string): Port<T>;
/**
 * Short alias for `createPort`. Intended for inline port declarations
 * inside `defineFeature`.
 *
 * An optional name improves diagnostics for unbound ports.
 *
 * @example
 * const BookingFeature = defineFeature({
 *   save: port<(booking: Booking) => void>("booking.save"),
 * });
 */
export declare const port: typeof createPort;
export declare function usePort<T extends PortFn>(port: Port<T>): AdapterFn<T>;
/**
 * Returns whether a port has an adapter in the global store.
 */
export declare function isPortBound(port: Port<any>): boolean;
export declare function setPortAdapter<T extends PortFn>(port: Port<T>, adapter: AdapterFn<T>): void;
export declare function setPortAdapters(adapters: [Port<any>, any][]): void;
/**
 * Removes an adapter from the store. Used by `core.dispose()` so that
 * disposed adapters are not resolved after shutdown.
 */
export declare function deletePortAdapter(port: Port<any>): void;
/**
 * Internal helper used by `Feature.use()`. Not part of the public package API.
 *
 * Resolves multiple ports provided as an object and returns the same keys
 * mapped to adapter implementations.
 */
export declare function usePorts<T extends Record<string, Port<any>>>(ports: T): {
    [K in keyof T]: T[K] extends Port<infer U> ? AdapterFn<U> : never;
};
export declare function resetDI(): void;
export {};
