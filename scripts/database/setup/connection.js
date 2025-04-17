import mysql from "mysql2/promise";
import * as config from "../../../config.js";

/** @type {import("@hubsome/types").DatabaseConnectionOptions} */
const connectionOptions = {
    connectionLimit: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password,
    typeCast: function (field, next) {
        if (field.type === "TINY" && field.length === 1) {
            const value = field.string();
            return value === "1"
        }
        if (field.type === "BLOB" && ["config", "data"].includes(field.name)) {
            try {
                return JSON.parse(field.string())
            } catch(error) {
                return field.string()
            }
        }
        return next();
    }
};

/** @type {import("mysql2/promise").Pool} */
let pool = null;

/**
 * creates the database connection pool if it doesn't exist
 */
function initializePool() {
    if (pool) {
        return pool;
    }
    pool = mysql.createPool(connectionOptions);
    pool.on("release", function (connection) { });
    pool.on("acquire", function (connection) { });
    pool.on("enqueue", function () {
        console.log("enqueue");
    });
    pool.on("connection", function () {
        console.log("connection");
    });
    pool.on("error", function (error) {
        console.log("Pool error:", error);
    });
    return pool;
}

export default initializePool();

export { connectionOptions };

/**
 * attempts to reconnect to the database (on an existing pool)
 * @returns {import("mysql2/promise").Pool | null} the connection pool if it exists
 */
export function reconnect() {
    const currentPool = initializePool();
    try {
        currentPool.query("USE ??;", [config.database.connection.name]);
        return currentPool;
    } catch (error) {
        console.error("Error during reconnect:", error);
        return null;
    }
}

/**
 * gets a connection from the pool
 * must be released after use
 * @returns {Promise<import("mysql2/promise").PoolConnection>}
 */
export async function connect() {
    const currentPool = initializePool();
    return await currentPool.getConnection();
}

/**
 * ends the connection pool
 * @returns {Promise<void>}
 */
export async function disconnect() {
    const currentPool = initializePool();
    if (currentPool) {
        await currentPool.end();
    }
}
