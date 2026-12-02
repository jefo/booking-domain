import type { AdapterFn, Port } from "./di.v2";
/**
 * A feature is the semantic modular unit of a service: a named set of ports
 * that describes one cohesive contract between application and infrastructure.
 *
 * A feature is not a NestJS-style module: it has no imports/exports, no
 * lifecycle and no visibility boundary. Those concerns belong to the
 * composition file (see ADR 0001).
 */
export type FeatureDef = Record<string, Port<any>>;
/**
 * A feature definition plus the `use()` sugar for resolving all its ports
 * in one call.
 */
export type Feature<T extends FeatureDef> = T & {
    use(): FeaturePorts<T>;
};
/**
 * Defines a feature by grouping its ports.
 *
 * This is the standard and primary way to define dependencies in SotaJS.
 * By declaring ports directly within defineFeature, you ensure high cohesion
 * and a clear contract for the infrastructure layer.
 *
 * Declare every port inline with `port<T>()`. Separate port files and
 * low-level `createPort` calls are not part of the public API.
 *
 * The returned object is a feature contract. Wiring it to an adapter is the
 * job of the composition root (`defineCore(...).bind(...)`), not of the
 * feature itself.
 *
 * @example
 * export const BucketFeature = defineFeature({
 *   upload: port<(file: Buffer, key: string) => void>(),
 *   download: port<(key: string) => Buffer>(),
 *   delete: port<(key: string) => void>(),
 * });
 *
 * // In a use case:
 * // const { upload } = BucketFeature.use();
 *
 * @param ports - An object containing the feature's ports.
 * @returns The feature definition with a `use()` method.
 */
export declare const defineFeature: <TDef extends FeatureDef>(ports: TDef) => Feature<TDef>;
/**
 * Extracts only the keys that really are ports, dropping helper properties
 * such as the non-enumerable `use` method.
 */
export type PortsOf<T> = {
    [K in keyof T as T[K] extends Port<any> ? K : never]: T[K];
};
/**
 * A type helper to extract the port signatures from a feature definition.
 * Used to ensure that an adapter class correctly implements all ports of a feature.
 *
 * Accepts both a plain port map and a `Feature<T>` (with `use`); `use` is
 * filtered out by {@link PortsOf} and never becomes an adapter requirement.
 *
 * @example
 * class S3BucketAdapter implements FeaturePorts<typeof BucketFeature> {
 *   async upload(file: Buffer, key: string) { ... }
 *   async download(key: string) { ... }
 *   async delete(key: string) { ... }
 * }
 */
export type FeaturePorts<T extends Record<string, any>> = {
    [K in keyof PortsOf<T>]: PortsOf<T>[K] extends Port<infer U> ? AdapterFn<U> : never;
};
