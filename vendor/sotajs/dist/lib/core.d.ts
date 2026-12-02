import type { FeaturePorts } from "./feature";
type FeaturesMap = Record<string, Record<string, any>>;
type AdapterClass<T extends Record<string, any>> = new (...args: any[]) => FeaturePorts<T>;
type AdapterFactory<T extends Record<string, any>> = (...args: any[]) => FeaturePorts<T>;
type AdapterInstance<T extends Record<string, any>> = FeaturePorts<T>;
/**
 * Anything that can be bound to a feature:
 * - an adapter class (`new () => Impl`)
 * - an adapter class with constructor arguments (`[Adapter, ...args]`)
 * - a factory function (`() => new Adapter(...)`)
 * - an already created instance (`new Adapter(...)`)
 */
export type AdapterSpec<T extends Record<string, any>> = AdapterClass<T> | AdapterFactory<T> | AdapterInstance<T> | [AdapterClass<T> | AdapterFactory<T>, ...any[]];
export type FeatureBinder<T extends Record<string, any>> = {
    bind(adapter: AdapterSpec<T>): void;
};
export type FeatureBinders<TFeatures extends FeaturesMap> = {
    [K in keyof TFeatures]: FeatureBinder<TFeatures[K]>;
};
export type Bindings<TFeatures extends FeaturesMap> = Partial<{
    [K in keyof TFeatures]: AdapterSpec<TFeatures[K]>;
}>;
export interface Core<TFeatures extends FeaturesMap> {
    /**
     * Binds concrete adapter implementations to the features defined in the core.
     * Use this for conditional/environment-specific wiring.
     */
    bindFeatures(binder: (features: FeatureBinders<TFeatures>) => void): void;
    /**
     * Declarative binding for the common case.
     *
     * @example
     * core.bind({
     *   booking: InMemoryBookingAdapter,
     *   payment: [YookassaAdapter, { shopId, secret }],
     *   logging: new ConsoleLoggerAdapter(),
     *   telegram: () => new TelegramAdapter(process.env.BOT_TOKEN!),
     * });
     */
    bind(bindings: Bindings<TFeatures>): Core<TFeatures>;
    /**
     * Checks that every port of every feature is bound.
     * Call it at application startup, before serving traffic.
     * Throws with the list of unbound `feature.port` pairs.
     */
    validate(): void;
    /**
     * Unbinds all feature ports and disposes created adapters.
     * Calls `dispose()` or `close()` on each adapter when present.
     */
    dispose(): Promise<void>;
}
/**
 * Defines the application core — the explicit composition root.
 *
 * `core` collects all features of the application and is the only place that
 * knows the complete feature set. Adapters are wired explicitly via
 * `bind()` (simple case) or `bindFeatures()` (conditional/environment case).
 *
 * There is no auto-discovery, decorator scanning or dependency graph here:
 * composition lives in dedicated composition files (see ADR 0001).
 *
 * SotaJS uses one DI store per process: run one application instance per
 * process. Tests that need different configurations should use resetDI()
 * or separate processes, not ambient scopes.
 *
 * @param features - A map of feature names to their definitions created by `defineFeature`.
 * @returns A core object with `bind` / `bindFeatures` / `validate` / `dispose` methods.
 */
export declare const defineCore: <TFeatures extends FeaturesMap>(features: TFeatures) => Core<TFeatures>;
export {};
