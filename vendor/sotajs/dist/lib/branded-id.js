"use strict";
// ── Types ───────────────────────────────────────────────────────────────
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBrandedId = createBrandedId;
function resolveValidator(config) {
    if (config.schema)
        return (v) => config.schema.parse(v);
    if (config.type) {
        const t = config.type;
        if (typeof t.assert === "function")
            return (v) => t.assert(v);
        return (v) => config.type(v);
    }
    if (config.validate)
        return config.validate;
    throw new Error("BrandedId config must have one of: schema, type, or validate");
}
/**
 * Creates a BrandedId class — typed identity wrappers.
 *
 * Supports three validation modes:
 * - `schema` — Zod / Valibot (`.parse()`)
 * - `type` — ArkType (callable, fastest)
 * - `validate` — custom function
 *
 * @example ArkType
 * ```ts
 * const UserId = createBrandedId({
 *   brand: "UserId",
 *   type: type("string"),
 * });
 * ```
 */
function createBrandedId(config) {
    const validate = resolveValidator(config);
    class BrandedId {
        constructor(value) {
            this.value = value;
        }
        static create(raw) {
            const validated = validate(raw);
            return new BrandedId(validated);
        }
        equals(other) {
            return this.value === other.value;
        }
        toString() {
            return this.value;
        }
        toJSON() {
            return this.value;
        }
    }
    return BrandedId;
}
