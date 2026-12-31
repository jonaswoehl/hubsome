/**
 * the statuses of shared/status.ts: the default messages and types of the known codes, and how any error becomes a
 * `StatusError` a client can react to.
 * run with `npm test` after a build (`node --test` on the compiled files). a status logs itself, the log is silenced
 */
import { beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

import { Status, StatusError, toStatus } from "../scripts/shared/status.js";

describe("status", function () {
    beforeEach(function () {
        mock.restoreAll();
        mock.method(console, "log", () => undefined);
    });

    it("gives the known codes a message and a type", function () {
        assert.deepEqual({ ...new Status(200) }, { code: 200, message: "Ok", type: "success" });
        assert.deepEqual({ ...new Status(400) }, { code: 400, message: "bad request", type: "error" });
        assert.deepEqual({ ...new Status(403) }, { code: 403, message: "access to resource denied", type: "error" });
        assert.deepEqual({ ...new Status(404) }, { code: 404, message: "resource not found", type: "error" });
        assert.deepEqual({ ...new Status(503) }, { code: 503, message: "site is currently not available", type: "error" });
    });

    it("takes a message of its own for a known code", function () {
        const status = new Status(404, "no such page");
        assert.equal(status.message, "no such page");
        assert.equal(status.type, "error");
    });

    it("needs a message for another code, its type is the one given", function () {
        assert.throws(() => new Status(418), (error: unknown) => error === "no status message provided");
        const status = new Status(418, "a teapot", null, "warning");
        assert.deepEqual({ ...status }, { code: 418, message: "a teapot", type: "warning" });
        assert.equal(new Status(422, "invalid").type, undefined);
    });

    it("logs a 404 in a single line", function () {
        const log = mock.method(console, "log", () => undefined);
        new Status(404, null, "/favicon.ico");
        assert.deepEqual(log.mock.calls[0]!.arguments, ["[status] 404 /favicon.ico"]);
    });
});

describe("status error", function () {
    beforeEach(function () {
        mock.restoreAll();
        mock.method(console, "log", () => undefined);
    });

    it("carries a stable reason, a message and data", function () {
        const error = new StatusError(409, "project_locked", "the project is locked", { uuid: "r-1" });
        assert.ok(error instanceof Status);
        assert.equal(error.code, 409);
        assert.equal(error.reason, "project_locked");
        assert.equal(error.message, "the project is locked");
        assert.equal(error.type, "error");
        assert.deepEqual(error.data, { uuid: "r-1" });
        assert.equal(new StatusError(404, "not_found", "gone").data, undefined);
    });

    it("keeps a status error as it is", function () {
        const error = new StatusError(409, "conflict", "conflict");
        assert.equal(toStatus(error), error);
    });

    it("turns a status into a status error with its code and message", function () {
        const error = toStatus(new Status(403, "no access"));
        assert.ok(error instanceof StatusError);
        assert.deepEqual([error.code, error.reason, error.message], [403, "error", "no access"]);
    });

    it("turns a text into a status error with the code given, 422 by default", function () {
        assert.deepEqual([toStatus("invalid code").code, toStatus("invalid code").message], [422, "invalid code"]);
        assert.equal(toStatus("not found", 404).code, 404);
    });

    it("takes the code of an object with a message as its reason", function () {
        const error = toStatus({ code: "slug_taken", message: "the slug is taken" });
        assert.deepEqual([error.code, error.reason, error.message], [422, "slug_taken", "the slug is taken"]);
        assert.equal(toStatus({ code: 23505, message: "duplicate" }).reason, "error");
    });

    it("does not pass on the message of an error or anything else", function () {
        for (const value of [new Error("password=secret"), new TypeError("x is undefined"), null, undefined, 42, {}]) {
            const error = toStatus(value);
            assert.deepEqual([error.code, error.reason, error.message], [500, "error", "the request failed"]);
        }
    });
});
