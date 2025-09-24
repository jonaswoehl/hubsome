import mysql from "mysql2/promise";

import connection, {
    connectionOptions,
    reconnect
} from "@src/scripts/database/setup/connection.js";
import initialize from "@src/scripts/database/setup/initialize.js";
import * as config from "@src/config.js";
import database from "@src/scripts/database/index.js";
import type { DatabaseCoreTableDefinitionList } from "@src/types/index.js";

async function createDatabase(name: string): Promise<void> {
    const { host, port, user, password } = connectionOptions;
    const connection = await mysql.createConnection({
        host,
        port,
        user,
        password
    });
    await connection.query(
        "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET ?? COLLATE ??",
        [
            name,
            config.database.format.character_set,
            config.database.format.collation
        ]
    );
}

async function removeDatabase(name: string): Promise<void> {
    await connection.query("DROP DATABASE IF EXISTS ??", [name]);
}
console.log(`deleting database '${config.database.connection.name}'`);
try {
    await removeDatabase(config.database.connection.name);
} catch (error) {}
console.log(`creating database '${config.database.connection.name}'`);
await createDatabase(config.database.connection.name);
console.log(`initializing database '${config.database.connection.name}'`);
reconnect();
await initialize(database as unknown as DatabaseCoreTableDefinitionList, {
    internal: true
});
console.log(
    `database '${config.database.connection.name}' recreated successfully`
);
