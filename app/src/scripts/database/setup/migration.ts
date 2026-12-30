/**
 * runs the migrations of `app/src/migrations` and keeps which ran in the table `migration` (id, when, under which
 * version of hubsome):
 *
 * - `database:prepare` runs every `auto` migration that has not run yet on each start, after the tables and columns an
 *   update added and before the columns it gave up are dropped
 * - a new database counts as having run every migration - it is created as the code describes it now
 * - a restored backup can bring older data back, so the restore runs every `auto` migration again (`again`), except those
 *   that changed nothing a backup holds (`again: false` of the migration)
 * - `manual` migrations only run through `npm run migrate <id>` (setup/migrate.ts)
 *
 * each migration runs in a transaction with its entry: one that fails changes nothing and stops the start
 */

import type { Client, ClientBase } from "pg";
import type { Migration } from "@src/types/index.js";

import * as config from "@src/config.js";
import { migrationAll, migrationFloor } from "@src/migrations/index.js";
import setup from "@src/scripts/database/migration/setup.js";
import { createTable, tableExists } from "@src/scripts/database/setup/initialize.js";

/** the table of the migrations that ran - no resource, and left out of backups (`hook/backup/create`) */
export const migrationTable = "migration";

/**
 * creates the table as `database/migration/setup.ts` describes it - before the other tables an update added, as the floor
 * is checked first
 */
export async function createMigrationTable(client: ClientBase): Promise<void> {
    if (await tableExists(migrationTable, client as Client)) {
        return;
    }
    await createTable(migrationTable, setup.column, client as Client);
}

/** 
 * the ids of the migrations that ran on this database 
 */
export async function getApplied(client: ClientBase): Promise<Set<string>> {
    const result = await client.query<{ id: string }>(`SELECT id FROM ${migrationTable}`);
    return new Set(result.rows.map(row => row.id));
}

async function markApplied(client: ClientBase, id: string): Promise<void> {
    await client.query(
        `INSERT INTO ${migrationTable} (id, version) VALUES ($1, $2)
         ON CONFLICT (id) DO UPDATE SET applied_at = CURRENT_TIMESTAMP, version = EXCLUDED.version`,
        [id, config.app.version ?? null]
    );
}

export function getMigration(id: string): Migration | undefined {
    return migrationAll.find(item => item.id === id);
}

/**
 * refuses a database older than the migrations that are kept: it did not run the newest one that was deleted
 * (`migrationFloor`), so it has to go through a version of hubsome that still brings it first
 */
export async function assertMigrationFloor(client: ClientBase): Promise<void> {
    if (!migrationFloor) {
        return;
    }
    const applied = await getApplied(client);
    if (!applied.has(migrationFloor)) {
        throw `the database is too old for this version of hubsome: it did not run the migration '${migrationFloor}'. `
            + "update to the last version of hubsome that brings it first, start it once, then update to this one";
    }
}

/** 
 * a new database is created as the code describes it now - every migration counts as run, the floor as well 
 */
export async function markAllApplied(client: ClientBase): Promise<void> {
    await createMigrationTable(client);
    for (const id of [...(migrationFloor ? [migrationFloor] : []), ...migrationAll.map(item => item.id)]) {
        await markApplied(client, id);
    }
}

/** 
 * runs one migration in a transaction with its entry 
 */
export async function runMigration(client: ClientBase, migration: Migration): Promise<void> {
    console.log(`migration '${migration.id}': ${migration.description}`);
    await client.query("BEGIN");
    try {
        await migration.run(client);
        await markApplied(client, migration.id);
        await client.query("COMMIT");
    } catch (error) {
        await client.query("ROLLBACK");
        throw `migration '${migration.id}' failed, nothing of it was changed: ${error}`;
    }
}

/**
 * runs the `auto` migrations that have not run on this database, in their order - with `again` those that ran as well,
 * e.g. after a backup was restored, unless a migration rules that out (`again: false`). the `manual` ones are left to
 * `npm run migrate`, which lists those that have not run
 */
export async function runMigrationsAutomatic(client: ClientBase, options?: { again?: boolean }): Promise<void> {
    await createMigrationTable(client);
    const applied = await getApplied(client);
    for (const migration of migrationAll) {
        if (migration.mode !== "auto" || (applied.has(migration.id) && (!options?.again || migration.again === false))) {
            continue;
        }
        await runMigration(client, migration);
    }
}
