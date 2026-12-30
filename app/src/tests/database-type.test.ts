/**
 * the values of the database as the app gets them (see database/setup/connection.ts): postgres hands a BIGINT and a
 * DECIMAL out as text.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

import "../scripts/database/setup/connection.js";

const parseBigint = pg.types.getTypeParser(pg.types.builtins.INT8);

describe("types of the database", function () {
    // e.g. the counter of a passkey, which the verification of a signin only takes as a number
    it("gives a bigint as a number", function () {
        assert.equal(parseBigint("0"), 0);
        assert.equal(parseBigint("-42"), -42);
        assert.equal(parseBigint("9007199254740991"), Number.MAX_SAFE_INTEGER);
    });

    it("keeps the digits of a bigint beyond the safe integers", function () {
        assert.equal(parseBigint("9007199254740993"), "9007199254740993");
        assert.equal(parseBigint("-9223372036854775808"), "-9223372036854775808");
    });
});
