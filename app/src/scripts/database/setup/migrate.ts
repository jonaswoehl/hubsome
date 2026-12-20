/**
 * `npm run migrate` lists the migrations of hubsome (`app/src/migrations`) and whether they ran on this database,
 * `npm run migrate <id>` runs one - a `manual` one, or an `auto` one again. see setup/migration.ts
 */

import { connect } from "@src/scripts/database/setup/connection.js";
import { migrationAll } from "@src/migrations/index.js";
import { createMigrationTable, getApplied, getMigration, runMigration } from "@src/scripts/database/setup/migration.js";

const [id] = process.argv.slice(2);
const client = await connect();
try {
    await createMigrationTable(client);
    if (!id) {
        const applied = await getApplied(client);
        for (const migration of migrationAll) {
            const state = applied.has(migration.id) ? "ran" : migration.mode === "manual" ? "open - npm run migrate " + migration.id : "open - runs with the next start";
            console.log(`${migration.id} (${migration.mode}): ${migration.description} - ${state}`);
        }
        process.exit(0);
    }
    const migration = getMigration(id);
    if (!migration) {
        throw `there is no migration '${id}' - npm run migrate lists them`;
    }
    await runMigration(client, migration);
    process.exit(0);
} catch (error) {
    console.error(error);
    process.exit(1);
} finally {
    client.release();
}
