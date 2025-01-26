import connection from "./connection.js";
import { connectionOptions } from "./connection.js";
import mysql from "mysql";

import { reconnect } from "./connection.js";
import initialize from "./initialize.js";
import * as config from "../../../config.js";
import * as tables from "../index.js";

/**
 * 
 * @param {string} name 
 * @returns {Promise<void>}
 */
function createDatabase(name) {
    return new Promise(function (resolve, reject) {
        const { host, port, user, password } = connectionOptions;
        mysql.createConnection({
            host,
            port,
            user,
            password
        }).query({
            sql: "CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET ?? COLLATE ??",
            values: [name, config.database.format.character_set, config.database.format.collation]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {string} name 
 * @returns {Promise<void>}
 */
function removeDatabase(name) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "DROP DATABASE IF EXISTS ??",
            values: [name]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}
console.log(`deleting database '${config.database.connection.name}'`);
try {
    await removeDatabase(config.database.connection.name);
} catch(error) {}
console.log(`creating database '${config.database.connection.name}'`);
await createDatabase(config.database.connection.name);
console.log(`initializing database '${config.database.connection.name}'`);
reconnect();
await initialize(tables, {
    internal: true
});
console.log(`database '${config.database.connection.name}' recreated successfully`)