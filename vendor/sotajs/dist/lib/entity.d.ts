export type PropertySetters<TProps extends {
    id: string;
}> = {
    [K in Exclude<keyof TProps, "id"> as `set${Capitalize<string & K>}`]: (value: TProps[K]) => void;
};
/** A Zod-like schema — has a .parse() method. */
interface SchemaLike<T> {
    parse(data: unknown): T;
}
/** An ArkType-like type — callable as a function. */
interface TypeLike<T> {
    (data: unknown): T;
    infer?: T;
}
export interface EntityConfig<TProps extends {
    id: string;
}, TActions extends Record<string, (props: TProps, ...args: any[]) => void>, TComputed extends Record<string, (props: TProps) => any> = {}> {
    /**
     * Zod / Valibot schema.
     * Provides automatic type inference + auto-setters via schema.shape.
     */
    schema?: SchemaLike<TProps>;
    /**
     * ArkType type.
     * Provides automatic type inference. Fastest validation path.
     */
    type?: TypeLike<TProps>;
    /**
     * Generic validate function. Use when schema/type are not provided,
     * or with any other validation library.
     */
    validate?: (data: unknown) => TProps;
    /** Domain actions that mutate a draft copy of props. */
    actions: TActions;
    /** Derived (computed) getters. */
    computed?: TComputed;
    /**
     * Self-contained invariants — business rules that must hold for this
     * entity's own state. Checked on create() and after every action().
     *
     * Unlike Aggregate invariants, these CANNOT reference nested entities
     * (there are none). For cross-entity consistency, use an Aggregate.
     */
    invariants?: Array<(props: TProps) => void>;
}
type ComputedGetters<TComputed> = TComputed extends Record<string, any> ? {
    [K in keyof TComputed]: TComputed[K] extends (props: any) => infer R ? R : never;
} : {};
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
export declare function createEntity<TProps extends {
    id: string;
}, TActions extends Record<string, (props: TProps, ...args: any[]) => void>, TComputed extends Record<string, (props: TProps) => any> = {}>(config: EntityConfig<TProps, TActions, TComputed>): {
    new (): never;
    create(data: unknown): {
        get id(): string;
        get props(): Readonly<TProps>;
        /** @deprecated Use `.props` instead. */
        get state(): Readonly<TProps>;
        equals(other?: /*elided*/ any | null): boolean;
        get actions(): { [K in string]: (...args: ((props: TProps, ...args: any[]) => void) extends (props: TProps, ...args: infer P) => any ? P : never) => void; };
    } & ComputedGetters<TComputed>;
};
export {};
