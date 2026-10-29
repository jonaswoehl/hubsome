import readline from "readline/promises";

import {
    connectionOptions,
    createConnection
} from "@src/scripts/database/setup/connection.js";
import initialize from "@src/scripts/database/setup/initialize.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

async function createDatabase(name: string): Promise<void> {
    const { host, port, user, password } = connectionOptions;
    const conn = await createConnection({
        host,
        port,
        user,
        password,
        database: "postgres"
    });
    try {
        await conn.query(`CREATE DATABASE "${name.replace(/"/g, '""')}"`);
    } catch (error: any) {
        if (error.code !== "42P04") {
            throw error;
        }
    }
    await conn.end();
}

async function removeDatabase(name: string): Promise<void> {
    const { host, port, user, password } = connectionOptions;
    const conn = await createConnection({
        host,
        port,
        user,
        password,
        database: "postgres"
    });
    await conn.query(`DROP DATABASE IF EXISTS "${name.replace(/"/g, '""')}"`);
    await conn.end();
}

/**
 * asks before anything is deleted
 */
async function confirmDeletion(name: string): Promise<boolean> {
    if (!process.stdin.isTTY) {
        console.log(`not deleting database '${name}': confirmation requires an interactive terminal`);
        return false;
    }
    const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
    try {
        while (true) {
            const answer = (
                await prompt.question(`all data of database '${name}' on ${connectionOptions.host}:${connectionOptions.port} will be deleted. continue? (y/n) `)
            ).trim().toLowerCase();
            switch (answer) {
                case "y":
                    return true;
                case "n":
                    return false;
            }
        }
    } catch (error) {
        // ctrl+c or ctrl+d instead of an answer
        if ((error as { code?: string })?.code === "ABORT_ERR") {
            console.log();
            return false;
        }
        throw error;
    } finally {
        prompt.close();
    }
}

if (!(await confirmDeletion(config.database.connection.name))) {
    console.log("cancelled - nothing was deleted");
    process.exit(0);
}

console.log(`deleting database '${config.database.connection.name}'`);
try {
    await removeDatabase(config.database.connection.name);
} catch (error) {
    console.log(error)
}
console.log(`creating database '${config.database.connection.name}'`);
await createDatabase(config.database.connection.name);
console.log(`initializing database '${config.database.connection.name}'`);
// await connect();
await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    internal: true
});
console.log(
    `database '${config.database.connection.name}' recreated successfully`
);
process.exit(0);