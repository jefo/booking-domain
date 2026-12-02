"use strict";
// Public API: one canonical path.
//
// Ports are declared with `port()` inside `defineFeature`.
// Use cases consume a feature with `Feature.use()`.
// The application is composed with `defineCore(...).bind(...)`.
//
// Low-level DI primitives (`createPort`, `usePort`, `usePorts`,
// `setPortAdapter`, ...) are implementation details and are intentionally
// not exported from the package root.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resetDI = exports.port = void 0;
var di_v2_1 = require("./di.v2");
Object.defineProperty(exports, "port", { enumerable: true, get: function () { return di_v2_1.port; } });
Object.defineProperty(exports, "resetDI", { enumerable: true, get: function () { return di_v2_1.resetDI; } });
__exportStar(require("./feature"), exports);
__exportStar(require("./core"), exports);
__exportStar(require("./aggregate"), exports);
__exportStar(require("./entity"), exports);
__exportStar(require("./branded-id"), exports);
__exportStar(require("./value-object"), exports);
