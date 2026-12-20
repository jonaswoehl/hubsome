/**
 * the migrations of app/src/migrations follow their rules - see migrations/index.ts and scripts/database/setup/migration.ts.
 * run with `npm test` after a build (`node --test` on the compiled files)
 */
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { migrationAll, migrationFloor } from "../migrations/index.js";

/** the files of the migrations next to their index, without the extension */
const fileAll = fs.readdirSync(path.join(import.meta.dirname, "../migrations"))
    .filter(name => name.endsWith(".js") && name !== "index.js")
    .map(name => name.slice(0, -".js".length));

describe("the migrations", function () {
    it("are each in a file named <yyyy-mm-dd>-<name>", function () {
        for (const name of fileAll) {
            assert.match(name, /^\d{4}-\d{2}-\d{2}-[a-z0-9]+(-[a-z0-9]+)*$/, name);
        }
    });

    it("are all in the list of the index, with the name of their file as id", function () {
        assert.deepEqual(migrationAll.map(item => item.id).sort(), [...fileAll].sort());
    });

    it("are listed in the order of their names, each once", function () {
        const ids = migrationAll.map(item => item.id);
        assert.deepEqual(ids, [...ids].sort());
        assert.equal(new Set(ids).size, ids.length);
    });

    it("say what they change and how they run", function () {
        for (const migration of migrationAll) {
            assert.ok(migration.description.trim(), migration.id);
            assert.ok(["auto", "manual"].includes(migration.mode), migration.id);
        }
    });

    it("keep only what is newer than the floor, the deleted migration the floor names", function () {
        if (!migrationFloor) {
            return;
        }
        assert.ok(!fileAll.includes(migrationFloor), "the floor names a migration that was deleted");
        for (const migration of migrationAll) {
            assert.ok(migration.id > migrationFloor, `${migration.id} is not newer than the floor ${migrationFloor}`);
        }
    });
});
