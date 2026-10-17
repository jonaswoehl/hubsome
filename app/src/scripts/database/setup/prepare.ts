/**
 * prepares the database for the start of the app without touching existing data: waits until the database
 * server accepts connections, creates the database if it is missing and initializes its tables if it is empty
 * (e.g. the first start of a docker container). a database with tables is left as it is - changes to the
 * table definitions are applied via database:check
 */

import type { Client } from "pg";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

import {
    connectionOptions,
    createConnection
} from "@src/scripts/database/setup/connection.js";
import initialize, { tableExists } from "@src/scripts/database/setup/initialize.js";
import * as config from "@src/config.js";

const { host, port, user, password, database: name } = connectionOptions;

/** how long the database server may take to accept connections, e.g. while its container starts */
const timeoutSeconds = parseInt(process.env.DATABASE_WAIT_TIMEOUT || "60");

/**
 * connects to the database server, retrying until it accepts connections or the timeout is reached
 */
async function connectWhenReady(): Promise<Client> {
    const deadline = Date.now() + timeoutSeconds * 1000;
    while (true) {
        try {
            return await createConnection({ host, port, user, password, database: "postgres" });
        } catch (error) {
            if (Date.now() > deadline) {
                throw `database server ${host}:${port} not reachable within ${timeoutSeconds} seconds: ${error}`;
            }
            console.log(`waiting for database server ${host}:${port}`);
            await new Promise(resolve => setTimeout(resolve, 2000));
        }
    }
}

const server = await connectWhenReady();
try {
    await server.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    console.log(`created database '${name}'`);
} catch (error: any) {
    // 42P04: the database exists already
    if (error.code !== "42P04") {
        throw error;
    }
}
await server.end();

const connection = await createConnection({ host, port, user, password, database: name });
// the settings are among the first tables created - without them the database has not been initialized yet
const initialized = await tableExists("setting", connection);
await connection.end();

if (initialized) {
    console.log(`database '${name}' is initialized already`);
} else {
    console.log(`initializing database '${config.database.connection.name}'`);
    const { default: database } = await import("@src/scripts/database/index.js");
    await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
        internal: true
    });
    console.log(`database '${name}' initialized successfully`);
}
process.exit(0);
