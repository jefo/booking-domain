"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defineCore = void 0;
const di_v2_1 = require("./di.v2");
function instantiate(spec, args = []) {
    if (typeof spec !== "function") {
        return spec;
    }
    const fn = spec;
    // Class constructors have a prototype with `constructor` pointing to themselves.
    // Arrow functions (factories) do not.
    if (fn.prototype && fn.prototype.constructor === fn) {
        return new fn(...args);
    }
    return fn(...args);
}
function resolveAdapter(spec) {
    if (Array.isArray(spec)) {
        const [adapter, ...args] = spec;
        return instantiate(adapter, args);
    }
    return instantiate(spec);
}
function bindImplementation(featureName, featureDef, implementation) {
    for (const portName in featureDef) {
        const port = featureDef[portName];
        const adapterMethod = implementation[portName];
        if (typeof adapterMethod !== "function") {
            throw new Error(`Adapter class for feature '${String(featureName)}' is missing method '${portName}'.`);
        }
        // Bind the method to its instance to preserve `this` context
        (0, di_v2_1.setPortAdapter)(port, adapterMethod.bind(implementation));
    }
}
function bindFeature(featureName, featureDef, spec) {
    const implementation = resolveAdapter(spec);
    bindImplementation(featureName, featureDef, implementation);
    return implementation;
}
async function disposeAdapter(adapter) {
    if (!adapter || typeof adapter !== "object")
        return;
    const disposable = adapter;
    if (typeof disposable.dispose === "function") {
        await disposable.dispose();
        return;
    }
    if (typeof disposable.close === "function") {
        await disposable.close();
    }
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
const defineCore = (features) => {
    const coreInstances = new Set();
    const assertKnownFeature = (key) => {
        if (!(key in features)) {
            throw new Error(`Unknown feature '${key}'.`);
        }
    };
    const bindOne = (key, spec) => {
        assertKnownFeature(key);
        const implementation = bindFeature(key, features[key], spec);
        coreInstances.add(implementation);
    };
    const featureBinders = () => {
        const binders = {};
        for (const key in features) {
            binders[key] = {
                bind: (spec) => {
                    bindOne(key, spec);
                },
            };
        }
        return binders;
    };
    const applyBindings = (bindings) => {
        for (const key of Object.keys(bindings)) {
            const spec = bindings[key];
            if (spec === undefined)
                continue;
            bindOne(key, spec);
        }
    };
    const assertFeaturesBound = () => {
        const missing = [];
        for (const key in features) {
            const featureDef = features[key];
            for (const portName in featureDef) {
                if (!(0, di_v2_1.isPortBound)(featureDef[portName])) {
                    missing.push(`${String(key)}.${portName}`);
                }
            }
        }
        if (missing.length > 0) {
            throw new Error(`Unbound ports: ${missing.join(", ")}. Bind them in the composition root or scope.`);
        }
    };
    const disposeInstances = async (instances) => {
        const unique = new Set(instances);
        await Promise.all([...unique].map(disposeAdapter));
    };
    const core = {
        bindFeatures: (binder) => {
            binder(featureBinders());
        },
        bind: (bindings) => {
            applyBindings(bindings);
            return core;
        },
        validate: () => {
            assertFeaturesBound();
        },
        dispose: async () => {
            for (const key in features) {
                const featureDef = features[key];
                for (const portName in featureDef) {
                    (0, di_v2_1.deletePortAdapter)(featureDef[portName]);
                }
            }
            const toDispose = [...coreInstances];
            coreInstances.clear();
            await disposeInstances(toDispose);
        },
    };
    return core;
};
exports.defineCore = defineCore;
