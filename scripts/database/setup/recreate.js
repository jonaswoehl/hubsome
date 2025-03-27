import connection from "./connection.js";
import { connectionOptions } from "./connection.js";
import mysql from "mysql2/promise";

import { reconnect } from "./connection.js";
import initialize from "./initialize.js";
import * as config from "../../../config.js";
import * as tables from "../index.js";

/**
 *
 * @param {string} name
 * @returns {Promise<void>}
 */
async function createDatabase(name) {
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

/**
 *
 * @param {string} name
 * @returns {Promise<void>}
 */
async function removeDatabase(name) {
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
await initialize(tables, {
    internal: true
});
console.log(
    `database '${config.database.connection.name}' recreated successfully`
);
