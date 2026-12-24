"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
class MaximoClientError extends Error {
    constructor(status, statusText, body, message) {
        super(message);
        this.status = status;
        this.statusText = statusText;
        this.body = body;
    }
}
exports.default = MaximoClientError;
//# sourceMappingURL=MaximoClientError.js.map