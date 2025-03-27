import mysql from "mysql2/promise";
import * as config from "../../../config.js";

/** @type {import("@hubsome/types").DatabaseConnectionOptions} */
const connectionOptions = {
    connectionLimit: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password
};

/** @type {import("mysql2/promise").Pool} */
let connection = null;

try {
    createConnection();
} catch (error) {}

/**
 *
 */
function createConnection() {
    connection = mysql.createPool(connectionOptions);
    connection.on("release", function (connection) {
        // console.log('Connection %d released', connection.threadId);
    });
    connection.on("acquire", function (connection) {
        // console.log('Connection %d acquired', connection.threadId);
    });

    connection.on("enqueue", function () {
        console.log("enqueue");
    });
    connection.on("connection", function () {
        console.log("connection");
    });
    connection.on("error", function (error) {
        console.log(error);
        switch (error.code) {
            case "PROTOCOL_CONNECTION_LOST":
                createConnection();
                break;
        }
    });
}

export default connection;

export { createConnection, connectionOptions };

/**
 *
 * @returns {Pool}
 */
export function reconnect() {
    try {
        connection.query("USE ??;", [config.database.connection.name]);
        return connection;
    } catch (error) {}
}

/**
 *
 * @returns {Promise<import("mysql2/promise").Connection>}
 */
export async function connect() {
    createConnection();
    const connectionGet = await connection.getConnection();
    return connectionGet;
}

/**
 *
 * @returns {Promise<void>}
 */
export async function disconnect() {
    await connection.end();
}
