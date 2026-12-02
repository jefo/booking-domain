"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAggregate = createAggregate;
// ── Internal storage ────────────────────────────────────────────────────
const aggregateProps = new WeakMap();
const aggregateEvents = new WeakMap();
// ── Helpers ─────────────────────────────────────────────────────────────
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
    throw new Error("Aggregate config must have one of: schema, type, or validate");
}
function hydrate(props, entities) {
    if (!entities)
        return props;
    const hydrated = { ...props };
    for (const key of Object.keys(entities)) {
        const EntityClass = entities[key];
        const value = props[key];
        if (EntityClass && value) {
            hydrated[key] = EntityClass.create(value);
        }
    }
    return hydrated;
}
// ── Factory ──────────────────────────────────────────────────────────────
function createAggregate(config) {
    const validate = resolveValidator(config);
    class Aggregate {
        constructor(props) {
            aggregateProps.set(this, props);
            aggregateEvents.set(this, []);
        }
        static create(data) {
            const raw = validate(data);
            const hydrated = hydrate(raw, config.entities);
            for (const inv of config.invariants) {
                inv(hydrated);
            }
            return new Aggregate(hydrated);
        }
        get id() {
            return aggregateProps.get(this).id;
        }
        get props() {
            const hydrated = aggregateProps.get(this);
            const dehydrated = { ...hydrated };
            if (config.entities) {
                for (const key of Object.keys(config.entities)) {
                    const val = hydrated[key];
                    if (val && typeof val.props !== "undefined") {
                        dehydrated[key] = val.props;
                    }
                    else if (val && typeof val.state !== "undefined") {
                        dehydrated[key] = val.state;
                    }
                }
            }
            return Object.freeze(dehydrated);
        }
        /** @deprecated Use `.props` instead. */
        get state() {
            return this.props;
        }
        getPendingEvents() {
            const events = [...(aggregateEvents.get(this) ?? [])];
            aggregateEvents.set(this, []);
            return events;
        }
        clearEvents() {
            aggregateEvents.set(this, []);
        }
        get actions() {
            const methods = {};
            for (const [name, fn] of Object.entries(config.actions)) {
                methods[name] = (...args) => {
                    const current = aggregateProps.get(this);
                    const draft = { ...current };
                    const result = fn(draft, ...args);
                    if (result && result.event) {
                        const events = aggregateEvents.get(this) ?? [];
                        events.push(result.event);
                        aggregateEvents.set(this, events);
                    }
                    for (const inv of config.invariants) {
                        inv(draft);
                    }
                    aggregateProps.set(this, draft);
                };
            }
            return methods;
        }
    }
    // Attach computed getters
    if (config.computed) {
        for (const key of Object.keys(config.computed)) {
            Object.defineProperty(Aggregate.prototype, key, {
                get() {
                    const props = aggregateProps.get(this);
                    return config.computed[key](props);
                },
                enumerable: true,
                configurable: true,
            });
        }
    }
    return Aggregate;
}
