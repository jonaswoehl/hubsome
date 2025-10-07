import type { DatabaseConnectionOptions } from "@types";
import type { Pool, PoolConnection } from "mysql2/promise";

import mysql from "mysql2/promise";

import * as config from "../../../config.js";

export const connectionOptions: DatabaseConnectionOptions = {
    connectionLimit: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password,
    typeCast: function (field, next) {
        if (field.type === "DECIMAL" || field.type === "NEWDECIMAL") {
            const value = field.string();
            return (value === null) ? null : Number(value);
        }
        if (field.type === "TINY" && field.length === 1) {
            const value = field.string();
            return value === "1";
        }
        if (field.type === "BLOB" && ["config", "data"].includes(field.name)) {
            const string = field.string();
            if (string) {
                return JSON.parse(string);
            }
            return null;
        }
        return next();
    }
};

let pool: Pool | null = null;

/**
 * creates the database connection pool if it doesn't exist
 */
function initializePool(): Pool {
    if (pool) {
        return pool;
    }
    pool = mysql.createPool(connectionOptions);
    pool.on("release", function (connection) {});
    pool.on("acquire", function (connection) {});
    pool.on("enqueue", function () {
    });
    pool.on("connection", function () {
    });
    return pool;
}

export default initializePool();

/**
 * attempts to reconnect to the database (on an existing pool)
 */
export function reconnect(): Pool | null {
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
 */
export async function connect(): Promise<PoolConnection> {
    const currentPool = initializePool();
    return await currentPool.getConnection();
}

/**
 * ends the connection pool
 */
export async function disconnect(): Promise<void> {
    const currentPool = initializePool();
    if (currentPool) {
        await currentPool.end();
    }
}
