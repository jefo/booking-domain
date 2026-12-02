"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.port = void 0;
exports.createPort = createPort;
exports.usePort = usePort;
exports.isPortBound = isPortBound;
exports.setPortAdapter = setPortAdapter;
exports.setPortAdapters = setPortAdapters;
exports.deletePortAdapter = deletePortAdapter;
exports.usePorts = usePorts;
exports.resetDI = resetDI;
// SotaJS DI runtime is a service locator, not a full IoC container:
// use cases explicitly pull dependencies via usePort / Feature.use().
//
// There is one store per process. SotaJS is designed around one application
// instance per process; tests reset the store with resetDI().
const store = new Map();
// Internal primitive. Public API uses `port` inside `defineFeature`.
function createPort(name) {
    const symbol = Symbol(name);
    const fn = () => {
        throw new Error(`Port with symbol ${symbol.toString()} was not provided`);
    };
    fn.symbol = symbol;
    return fn;
}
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
exports.port = createPort;
// Internal primitive. Public API resolves a whole feature via `Feature.use()`.
function usePort(port) {
    const adapter = store.get(port.symbol);
    if (!adapter) {
        const name = port.symbol.description ?? port.symbol.toString();
        throw new Error(`Adapter for port '${name}' is not set`);
    }
    return adapter;
}
/**
 * Returns whether a port has an adapter in the global store.
 */
function isPortBound(port) {
    return store.has(port.symbol);
}
// Internal primitive. Public API binds adapters through `core.bind()`.
function setPortAdapter(port, adapter) {
    store.set(port.symbol, adapter);
}
function setPortAdapters(adapters) {
    for (const [port, adapter] of adapters) {
        setPortAdapter(port, adapter);
    }
}
/**
 * Removes an adapter from the store. Used by `core.dispose()` so that
 * disposed adapters are not resolved after shutdown.
 */
function deletePortAdapter(port) {
    store.delete(port.symbol);
}
/**
 * Internal helper used by `Feature.use()`. Not part of the public package API.
 *
 * Resolves multiple ports provided as an object and returns the same keys
 * mapped to adapter implementations.
 */
function usePorts(ports) {
    const result = {};
    for (const key in ports) {
        try {
            result[key] = usePort(ports[key]);
        }
        catch {
            throw new Error(`Adapter for port '${key}' is not set`);
        }
    }
    return result;
}
function resetDI() {
    store.clear();
}
