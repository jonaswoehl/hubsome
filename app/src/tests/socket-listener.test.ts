/**
 * a listener run for an event of the page (scripts/socket/connection.ts): what it throws or rejects with is logged by its
 * name (with LOG_LEVEL=debug), and the run itself never fails. run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import type { ListenerErrorLog, ListenerErrorLogEntry } from "@src/types/index.js";

import { runListener } from "../scripts/socket/connection.js";

function collect(): { log: ListenerErrorLog; entries: ListenerErrorLogEntry[] } {
    const entries: ListenerErrorLogEntry[] = [];
    return { entries, log: (message, error) => entries.push({ message, error }) };
}

describe("a listener run", () => {
    it("waits for an async listener and logs nothing when it succeeds", async () => {
        const { log, entries } = collect();
        let done = false;
        await runListener("contact/send", "frontend", async () => {
            await new Promise(resolve => setTimeout(resolve, 5));
            done = true;
        }, log);
        assert.equal(done, true);
        assert.deepEqual(entries, []);
    });

    it("logs what an async listener rejects with, by its name and side", async () => {
        const { log, entries } = collect();
        const error = new Error("hook refused");
        await assert.doesNotReject(runListener("contact/send", "frontend", async () => {
            throw error;
        }, log));
        assert.equal(entries.length, 1);
        assert.match(entries[0]!.message, /frontend listener 'contact\/send' failed/);
        assert.equal(entries[0]!.error, error);
    });

    it("logs what a listener throws at once - also a string, as hubsome throws them", async () => {
        const { log, entries } = collect();
        await assert.doesNotReject(runListener("@hubsome/set", "backend", () => {
            throw "no key";
        }, log));
        assert.equal(entries.length, 1);
        assert.match(entries[0]!.message, /backend listener '@hubsome\/set' failed/);
        assert.equal(entries[0]!.error, "no key");
    });

    it("swallows an error without a log - as with a log level other than debug", async () => {
        await assert.doesNotReject(runListener("contact/send", "frontend", async () => {
            throw new Error("hook refused");
        }, null));
    });

    it("ignores what a listener returns", async () => {
        const { log, entries } = collect();
        assert.equal(await runListener("a", "frontend", () => 42, log), undefined);
        assert.deepEqual(entries, []);
    });
});
