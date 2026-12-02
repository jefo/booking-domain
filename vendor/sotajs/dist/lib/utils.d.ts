/**
 * Recursively freezes an object and all its properties.
 * Internal utility — no external dependencies.
 */
export declare function deepFreeze<T extends object>(obj: T): Readonly<T>;
