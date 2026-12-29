/**
 * a business with the orders made for it and by its api keys (database/business/shared). run with `npm test` after a build
 * (`node --test` on the compiled files) - the database is replaced by the rows given here
 */
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import assert from "node:assert/strict";

import type { BusinessRaw } from "@src/types/index.js";

import connection from "../scripts/database/setup/connection.js";
import { extend } from "../scripts/database/business/shared.js";
import { resetCache, seedCache, setting } from "./support/cache.js";

/** more queries than a business of the tests needs - an endless loop fails instead of running on */
const queryLimit = 200;

/**
 * answers the queries for the orders and the api keys of an owner, `<table>:<resource>` - every other one finds nothing
 */
function answer(rows: Record<string, { uuid: string }[]>): void {
    let count = 0;
    mock.method(connection, "query", async (query: string, value?: unknown[]) => {
        if (++count > queryLimit) {
            throw "too many queries";
        }
        const table = /FROM "?(order|api)"? WHERE resource = \$1 AND resource_uuid = \$2/.exec(query)?.[1];
        const found = (table ? rows[`${table}:${value?.[0]}`] : null) ?? [];
        return { rows: found.map(item => ({ ...item })), rowCount: found.length };
    });
}

const business = () => ({ uuid: "business-1", name: "Example" }) as BusinessRaw;

describe("the orders of a business", function () {
    beforeEach(function () {
        resetCache();
        seedCache({ setting: setting() });
    });

    afterEach(function () {
        mock.restoreAll();
        resetCache();
    });

    it("are each there once", async function () {
        answer({ "order:business": [{ uuid: "order-1" }, { uuid: "order-2" }] });
        const { order } = await extend(business());
        assert.deepEqual(order?.map(item => item.uuid), ["order-1", "order-2"]);
        assert.equal(order?.[0]?._resource, "order");
    });

    it("include those of its api keys", async function () {
        answer({ "order:business": [{ uuid: "order-1" }], "api:business": [{ uuid: "api-1" }], "order:api": [{ uuid: "order-2" }] });
        assert.deepEqual((await extend(business())).order?.map(item => item.uuid), ["order-1", "order-2"]);
    });

    it("are null without one", async function () {
        answer({});
        assert.equal((await extend(business())).order, null);
    });
});
