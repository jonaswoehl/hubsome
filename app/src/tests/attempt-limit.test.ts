/**
 * how often something may happen within a window (see shared/attempt-limit.ts) - signin mails, codes, passwords tried.
 * run with `npm test` after a build (`node --test` on the compiled files). the clock is mocked, every test counts
 * under keys of its own, as the counts are kept for the whole process
 */
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

import { attemptValid, sweepAttempts } from "../scripts/shared/attempt-limit.js";

const minute = 60 * 1000;

describe("attempt limit", function () {
    beforeEach(() => mock.timers.enable({ apis: ["Date"], now: 1_000_000_000_000 }));
    afterEach(() => mock.timers.reset());

    it("allows as many attempts as the limit, then refuses", function () {
        for (let index = 0; index < 3; index++) {
            assert.equal(attemptValid("limit", 3, minute), true, String(index));
        }
        assert.equal(attemptValid("limit", 3, minute), false);
        assert.equal(attemptValid("limit", 3, minute), false);
    });

    it("counts every key on its own", function () {
        assert.equal(attemptValid("key:a", 1, minute), true);
        assert.equal(attemptValid("key:a", 1, minute), false);
        assert.equal(attemptValid("key:b", 1, minute), true);
    });

    it("refuses everything with a limit of 0", function () {
        assert.equal(attemptValid("zero", 0, minute), false);
    });

    it("allows again once the attempts are older than the window", function () {
        assert.equal(attemptValid("window", 2, minute), true);
        mock.timers.tick(30 * 1000);
        assert.equal(attemptValid("window", 2, minute), true);
        assert.equal(attemptValid("window", 2, minute), false);
        // the first attempt is exactly one window old - it no longer counts
        mock.timers.tick(30 * 1000);
        assert.equal(attemptValid("window", 2, minute), true);
        assert.equal(attemptValid("window", 2, minute), false);
    });

    it("does not count a refused attempt", function () {
        assert.equal(attemptValid("refused", 1, minute), true);
        for (let index = 0; index < 10; index++) {
            mock.timers.tick(5 * 1000);
            assert.equal(attemptValid("refused", 1, minute), false);
        }
        // one window after the one allowed attempt - the refused ones in between did not extend it
        mock.timers.tick(10 * 1000);
        assert.equal(attemptValid("refused", 1, minute), true);
    });

    it("sweeps the keys whose attempts are all older than an hour", function () {
        const window = 2 * 60 * minute;
        assert.equal(attemptValid("sweep:old", 1, window), true);
        mock.timers.tick(61 * minute);
        assert.equal(attemptValid("sweep:recent", 1, window), true);
        sweepAttempts();
        // within the window of two hours, so only a key that was swept allows again
        assert.equal(attemptValid("sweep:old", 1, window), true);
        assert.equal(attemptValid("sweep:recent", 1, window), false);
    });

    it("keeps a key with one attempt younger than an hour", function () {
        const window = 2 * 60 * minute;
        assert.equal(attemptValid("sweep:mixed", 2, window), true);
        mock.timers.tick(61 * minute);
        assert.equal(attemptValid("sweep:mixed", 2, window), true);
        sweepAttempts();
        assert.equal(attemptValid("sweep:mixed", 2, window), false);
    });
});
