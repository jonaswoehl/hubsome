import pg from "pg";

import * as config from "@src/config.js";
import { connectionOptions } from "@src/scripts/database/setup/connection.js";

/**
 * runs a job on one instance only: the instances that share a database agree by an advisory lock of postgres, which is
 * gone with the connection - also when an instance dies in the middle. the others skip the job.
 *
 * the lock is held on a connection of its own, not one of the pool: the job queries through the pool, and several jobs
 * that each held one of its connections while waiting for another would wait for each other forever
 * @returns whether it ran here
 */
export async function runExclusive(name: string, job: () => Promise<void>): Promise<boolean> {
    const client = new pg.Client({ ...connectionOptions, ssl: config.database.connection.ssl });
    // a connection that is lost while the job runs is no crash of the app - the lock is gone, the job goes on
    client.on("error", () => {});
    try {
        await client.connect();
        const { rows } = await client.query<{ locked: boolean }>("SELECT pg_try_advisory_lock(hashtext($1)) AS locked", [`hubsome:${name}`]);
        if (!rows.at(0)?.locked) {
            return false;
        }
        await job();
        return true;
    } finally {
        // ending the connection gives the lock back
        await client.end().catch(() => {});
    }
}
