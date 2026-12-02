interface SchemaLike<T> {
    parse(data: unknown): T;
}
interface TypeLike<T> {
    (data: unknown): T;
    infer?: T;
}
export interface BrandedIdConfig {
    /** A unique brand string literal for TypeScript branding. */
    brand: string;
    /** Zod / Valibot schema for the ID value. */
    schema?: SchemaLike<string>;
    /** ArkType type for the ID value. Fastest. */
    type?: TypeLike<string>;
    /** Generic validate function. */
    validate?: (value: string) => string;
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
export declare function createBrandedId(config: BrandedIdConfig): {
    new (): never;
    create(value: string): {
        readonly value: string & {
            readonly __brand: typeof config.brand;
        };
        equals(other: /*elided*/ any): boolean;
        toString(): string;
        toJSON(): string;
    };
} & {
    readonly __brand: typeof config.brand;
};
export {};
