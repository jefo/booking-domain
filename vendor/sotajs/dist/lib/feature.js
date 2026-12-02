"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defineFeature = void 0;
const di_v2_1 = require("./di.v2");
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
const defineFeature = (ports) => {
    if (Object.prototype.hasOwnProperty.call(ports, "use")) {
        throw new Error("'use' is a reserved feature key: Feature.use() is provided by the framework.");
    }
    const feature = ports;
    // Non-enumerable so that `use` never looks like a port and is not
    // copied by spread / Object.keys when features are composed.
    Object.defineProperty(feature, "use", {
        value: () => (0, di_v2_1.usePorts)(ports),
        enumerable: false,
        configurable: false,
        writable: false,
    });
    return feature;
};
exports.defineFeature = defineFeature;
