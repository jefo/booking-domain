"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deepFreeze = deepFreeze;
/**
 * Recursively freezes an object and all its properties.
 * Internal utility — no external dependencies.
 */
function deepFreeze(obj) {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
        const prop = obj[key];
        if (prop !== null &&
            typeof prop === "object" &&
            !Object.isFrozen(prop)) {
            deepFreeze(prop);
        }
    }
    return obj;
}
