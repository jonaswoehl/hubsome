/**
 * the tokens of signin, signup and password reset links (see shared/token.ts): random hex, and when they expire -
 * after `core.security.session.signin.token.window` (milliseconds) or the minutes a caller gives.
 * run with `npm test` after a build (`node --test` on the compiled files). the settings come from the core cache
 */
import { beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";

import { create, getExpiryDate } from "../scripts/shared/token.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

const created = new Date("2026-01-01T12:00:00.000Z");
const minute = 60 * 1000;

describe("token", function () {
    it("creates a hex token of twice the length in characters", function () {
        assert.match(create(32), /^[0-9a-f]{64}$/);
        assert.match(create(1), /^[0-9a-f]{2}$/);
        assert.equal(create(0), "");
    });

    it("creates a different token every time", function () {
        const token = new Set(Array.from({ length: 100 }, () => create(16)));
        assert.equal(token.size, 100);
    });
});

describe("token expiry", function () {
    beforeEach(() => {
        resetCache();
        seedCache({ setting: setting() });
    });

    it("expires after the window of the settings, in milliseconds", function () {
        assert.equal(getExpiryDate(created).getTime(), created.getTime() + 7200000);
        seedCache({ setting: setting({ core: { security: { session: { signin: { token: { window: 15 * minute } } } } } }) });
        assert.equal(getExpiryDate(created).getTime(), created.getTime() + 15 * minute);
    });

    it("expires after the minutes a caller gives", function () {
        assert.equal(getExpiryDate(created, 2).getTime(), created.getTime() + 2 * minute);
        assert.equal(getExpiryDate(created, 24 * 60).getTime(), created.getTime() + 24 * 60 * minute);
        assert.equal(getExpiryDate(created, 0.5).getTime(), created.getTime() + 30 * 1000);
    });

    it("takes the window of the settings for no minutes or 0 minutes", function () {
        // 0 is no duration a link could be used in - it counts as not given, as `minutes ? … : window` reads it
        assert.equal(getExpiryDate(created, undefined).getTime(), created.getTime() + 7200000);
        assert.equal(getExpiryDate(created, 0).getTime(), created.getTime() + 7200000);
    });

    it("does not change the date it is given", function () {
        const date = new Date(created);
        getExpiryDate(date, 5);
        assert.equal(date.getTime(), created.getTime());
    });

    it("takes a date as a string or a number, as read from json", function () {
        assert.equal(getExpiryDate(created.toISOString() as unknown as Date, 1).getTime(), created.getTime() + minute);
        assert.equal(getExpiryDate(created.getTime() as unknown as Date, 1).getTime(), created.getTime() + minute);
    });
});
