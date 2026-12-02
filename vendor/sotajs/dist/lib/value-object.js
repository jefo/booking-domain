"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createValueObject = createValueObject;
const utils_1 = require("./utils");
// ── Internal state storage ──────────────────────────────────────────────
const voProps = new WeakMap();
// ── Helpers ──────────────────────────────────────────────────────────────
function resolveValidator(config) {
    if (config.schema)
        return (d) => config.schema.parse(d);
    if (config.type) {
        const t = config.type;
        if (typeof t.assert === "function")
            return (d) => t.assert(d);
        return (d) => config.type(d);
    }
    if (config.validate)
        return config.validate;
    throw new Error("ValueObject config must have one of: schema, type, or validate");
}
// ── Factory ──────────────────────────────────────────────────────────────
/**
 * Creates a Value Object class from a declarative config.
 *
 * Supports three validation modes:
 * - `schema` — Zod / Valibot (`.parse()`)
 * - `type` — ArkType (callable, fastest)
 * - `validate` — custom function
 *
 * @example
 * ```ts
 * const Money = createValueObject({
 *   schema: z.object({ amount: z.number(), currency: z.string() }),
 *   actions: { add: (draft, other) => { draft.amount += other.amount; } },
 * });
 * ```
 */
function createValueObject(config) {
    const validate = resolveValidator(config);
    class ValueObject {
        constructor(props) {
            voProps.set(this, props);
        }
        static create(data) {
            const parsed = validate(data);
            return new ValueObject(parsed);
        }
        get props() {
            const current = voProps.get(this);
            return (0, utils_1.deepFreeze)({ ...current });
        }
        equals(other) {
            if (!other)
                return false;
            return JSON.stringify(this.props) === JSON.stringify(other.props);
        }
        get actions() {
            const methods = {};
            const actions = config.actions ?? {};
            for (const [name, fn] of Object.entries(actions)) {
                methods[name] = (...args) => {
                    const current = voProps.get(this);
                    const draft = { ...current };
                    fn(draft, ...args);
                    voProps.set(this, draft);
                };
            }
            return methods;
        }
    }
    // Attach computed getters
    if (config.computed) {
        for (const key of Object.keys(config.computed)) {
            Object.defineProperty(ValueObject.prototype, key, {
                get() {
                    const state = voProps.get(this);
                    return config.computed[key](state);
                },
                enumerable: true,
                configurable: true,
            });
        }
    }
    return ValueObject;
}
