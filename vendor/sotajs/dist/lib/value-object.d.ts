interface SchemaLike<T> {
    parse(data: unknown): T;
}
interface TypeLike<T> {
    (data: unknown): T;
    infer?: T;
}
type ComputedGetters<TComputed> = TComputed extends Record<string, any> ? {
    [K in keyof TComputed]: TComputed[K] extends (state: any) => infer R ? R : never;
} : {};
export interface ValueObjectConfig<TProps, TActions extends Record<string, (state: TProps, ...args: any[]) => void> = {}, TComputed extends Record<string, (state: TProps) => any> = {}> {
    /** Zod / Valibot schema. */
    schema?: SchemaLike<TProps>;
    /** ArkType type. Fastest validation path. */
    type?: TypeLike<TProps>;
    /** Generic validate function. */
    validate?: (data: unknown) => TProps;
    /** Domain actions that mutate a draft copy of state. */
    actions?: TActions;
    /** Derived (computed) getters. */
    computed?: TComputed;
}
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
export declare function createValueObject<TProps, TActions extends Record<string, (state: TProps, ...args: any[]) => void> = {}, TComputed extends Record<string, (state: TProps) => any> = {}>(config: ValueObjectConfig<TProps, TActions, TComputed>): {
    new (): never;
    create(data: unknown): {
        get props(): Readonly<TProps>;
        equals(other?: /*elided*/ any | null): boolean;
        get actions(): { [K in keyof TActions]: (...args: TActions[K] extends (state: TProps, ...args: infer P) => any ? P : never) => void; };
    } & ComputedGetters<TComputed>;
};
export {};
