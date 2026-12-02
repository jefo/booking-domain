export interface IDomainEvent {
    aggregateId: string;
    timestamp: Date;
}
type EntityClass = {
    create(data: unknown): any;
};
type EntitiesMap<TProps> = {
    [K in keyof TProps]?: EntityClass;
};
type HydratedProps<TProps, TEntities> = {
    [K in keyof TProps]: K extends keyof TEntities ? TEntities[K] extends EntityClass ? ReturnType<TEntities[K]["create"]> : TProps[K] : TProps[K];
};
interface SchemaLike<T> {
    parse(data: unknown): T;
}
interface TypeLike<T> {
    (data: unknown): T;
    infer?: T;
}
export interface AggregateConfig<TProps extends {
    id: string;
}, TEntities extends EntitiesMap<TProps>, TActions extends Record<string, (props: HydratedProps<TProps, TEntities>, ...args: any[]) => any>, TComputed extends Record<string, (props: HydratedProps<TProps, TEntities>) => any> = {}> {
    name: string;
    /** Zod / Valibot schema. Type inference + auto-setters from .shape. */
    schema?: SchemaLike<TProps>;
    /** ArkType type. Fastest validation path. */
    type?: TypeLike<TProps>;
    /** Generic validate function. */
    validate?: (data: unknown) => TProps;
    entities?: TEntities;
    invariants: Array<(props: HydratedProps<TProps, TEntities>) => void>;
    actions: TActions;
    computed?: TComputed;
}
type ComputedGetters<TComputed> = TComputed extends Record<string, any> ? {
    [K in keyof TComputed]: TComputed[K] extends (props: any) => infer R ? R : never;
} : {};
export declare function createAggregate<TProps extends {
    id: string;
}, TEntities extends EntitiesMap<TProps>, TActions extends Record<string, (props: HydratedProps<TProps, TEntities>, ...args: any[]) => any>, TComputed extends Record<string, (props: HydratedProps<TProps, TEntities>) => any> = {}>(config: AggregateConfig<TProps, TEntities, TActions, TComputed>): {
    new (): never;
    create(data: unknown): {
        get id(): string;
        get props(): Readonly<TProps>;
        /** @deprecated Use `.props` instead. */
        get state(): Readonly<TProps>;
        getPendingEvents(): IDomainEvent[];
        clearEvents(): void;
        get actions(): { [K in keyof TActions]: (...args: TActions[K] extends (props: HydratedProps<TProps, TEntities>, ...args: infer P) => any ? P : never) => void; };
    } & ComputedGetters<TComputed>;
};
export {};
