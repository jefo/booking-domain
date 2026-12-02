"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createEntity = createEntity;
const utils_1 = require("./utils");
// ── Internal state storage ──────────────────────────────────────────────
const entityProps = new WeakMap();
// ── Validation resolver ──────────────────────────────────────────────────
function resolveValidator(config) {
    if (config.schema)
        return (d) => config.schema.parse(d);
    if (config.type) {
        // ArkType returns errors instead of throwing; use .assert() when available
        const t = config.type;
        if (typeof t.assert === "function") {
            return (d) => t.assert(d);
        }
        return (d) => config.type(d);
    }
    if (config.validate)
        return config.validate;
    throw new Error("Entity config must have one of: schema, type, or validate");
}
// ── Auto-setters ─────────────────────────────────────────────────────────
function generateSetters(sample, fieldValidators = {}) {
    const setters = {};
    for (const key of Object.keys(sample)) {
        if (key === "id")
            continue;
        const capitalizedKey = key.charAt(0).toUpperCase() + key.slice(1);
        const setterName = `set${capitalizedKey}`;
        setters[setterName] = (draft, value) => {
            // Validate the value against the field's schema (when available)
            // before mutating the draft. This keeps auto-setters as safe as actions.
            const parsed = fieldValidators[key]
                ? fieldValidators[key].parse(value)
                : value;
            draft[key] = parsed;
        };
    }
    return setters;
}
function resolveAutoSetters(config, validate) {
    // Zod-like schema with .shape — introspect keys directly (zero overhead)
    if (config.schema && "shape" in config.schema) {
        const shape = config.schema.shape;
        const sample = {};
        const fieldValidators = {};
        sample.id = "any";
        for (const key of Object.keys(shape)) {
            if (key === "id")
                continue;
            sample[key] = undefined;
            const field = shape[key];
            if (typeof field?.parse === "function") {
                fieldValidators[key] = field;
            }
        }
        return generateSetters(sample, fieldValidators);
    }
    // Try validate({ id: "any" }) to discover keys
    try {
        const sample = validate({ id: "any" });
        return generateSetters(sample);
    }
    catch {
        return {};
    }
}
// ── Factory ──────────────────────────────────────────────────────────────
/**
 * Creates an Entity class from a declarative config.
 *
 * Supports three validation modes:
 * - `schema` — Zod / Valibot (`.parse()`, auto-setters from `.shape`)
 * - `type` — ArkType (fastest, callable)
 * - `validate` — any custom function
 *
 * Self-contained invariants are checked on `create()` and after every action.
 * For cross-entity invariants, use {@link createAggregate}.
 *
 * @example Zod
 * ```ts
 * const User = createEntity({
 *   schema: z.object({
 *     id: z.string(),
 *     name: z.string(),
 *     status: z.enum(["active", "inactive"]),
 *     deactivatedAt: z.date().optional(),
 *   }),
 *   actions: {
 *     deactivate: (draft) => {
 *       draft.status = "inactive";
 *       draft.deactivatedAt = new Date();
 *     },
 *   },
 *   invariants: [
 *     (props) => {
 *       if (props.status === "inactive" && !props.deactivatedAt) {
 *         throw new Error("inactive user must have deactivatedAt");
 *       }
 *     },
 *   ],
 * });
 * ```
 *
 * @example ArkType
 * ```ts
 * const User = createEntity({
 *   type: type({
 *     id: "string",
 *     name: "string",
 *     status: "\"active\" | \"inactive\"",
 *     "deactivatedAt?": "Date",
 *   }),
 *   actions: {
 *     deactivate: (draft) => {
 *       draft.status = "inactive";
 *       draft.deactivatedAt = new Date();
 *     },
 *   },
 * });
 * ```
 */
function createEntity(config) {
    const validate = resolveValidator(config);
    const autoSetters = resolveAutoSetters(config, validate);
    const allActions = { ...config.actions, ...autoSetters };
    class Entity {
        constructor(props) {
            entityProps.set(this, props);
        }
        static create(data) {
            const props = validate(data);
            if (config.invariants) {
                for (const inv of config.invariants) {
                    inv(props);
                }
            }
            return new Entity(props);
        }
        get id() {
            return entityProps.get(this).id;
        }
        get props() {
            const current = entityProps.get(this);
            return (0, utils_1.deepFreeze)({ ...current });
        }
        /** @deprecated Use `.props` instead. */
        get state() {
            return this.props;
        }
        equals(other) {
            if (!other)
                return false;
            return this.id === other.id;
        }
        get actions() {
            const actionMethods = {};
            for (const [name, fn] of Object.entries(allActions)) {
                actionMethods[name] = (...args) => {
                    const current = entityProps.get(this);
                    const draft = { ...current };
                    fn(draft, ...args);
                    if (config.invariants) {
                        for (const inv of config.invariants) {
                            inv(draft);
                        }
                    }
                    entityProps.set(this, draft);
                };
            }
            return actionMethods;
        }
    }
    // Attach computed getters to prototype
    if (config.computed) {
        for (const key of Object.keys(config.computed)) {
            Object.defineProperty(Entity.prototype, key, {
                get() {
                    const props = entityProps.get(this);
                    return config.computed[key](props);
                },
                enumerable: true,
                configurable: true,
            });
        }
    }
    return Entity;
}
