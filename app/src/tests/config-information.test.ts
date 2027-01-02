/**
 * the columns `information` of a config.json is stored in - see scripts/shared/config-information.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getInformationColumn } from "../scripts/shared/config-information.js";

const definition = {
    column: { name: { type: "VARCHAR(10)" }, version: { type: "VARCHAR(5)" } }
} as any;
const column = ["name", "version"] as const;
const current = { name: "Old", version: "0.1.0" };

describe("information of a config.json", function () {
    it("takes every given value over, and only the columns asked for", function () {
        assert.deepEqual(
            getInformationColumn(definition, column, { name: "New", version: "0.2.0", license: "MIT" }, { ...current, uuid: "1" } as any),
            { name: "New", version: "0.2.0" }
        );
    });

    it("keeps the current value of what is missing or no text", function () {
        assert.deepEqual(getInformationColumn(definition, column, { version: 2 }, current), current);
        assert.deepEqual(getInformationColumn(definition, column, undefined, current), current);
    });

    it("cuts a text that is longer than its column", function () {
        assert.equal(getInformationColumn(definition, column, { name: "a name that is too long" }, current).name, "a name tha");
    });
});
