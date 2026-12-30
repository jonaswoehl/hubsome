import type { DatabasePoolConnectionOptions, DatabaseClientConnectionOptions } from "@types";
import pg, { Client, Pool, type PoolClient } from "pg";
import format from "pg-format";

import * as config from "@src/config.js";

export const connectionOptions: DatabasePoolConnectionOptions = {
    max: config.database.connection.pool_size,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password
};

let pool: Pool | null = null;

function initializePool() {
    if (pool) {
        return pool
    }
    pool = new pg.Pool({
        max: config.database.connection.pool_size,
        ssl: config.database.connection.ssl,
        host: config.database.connection.host,
        database: config.database.connection.name,
        port: config.database.connection.port,
        user: config.database.connection.user,
        password: config.database.connection.password,
        // CURRENT_TIMESTAMP in UTC
        options: "-c timezone=UTC"
    });
    return pool
}

export default initializePool();

// the TIMESTAMP columns carry no time zone, and the database fills them with its clock (CURRENT_TIMESTAMP) in UTC
// the session time zone of every connection is set to it. they are read and written as UTC
pg.defaults.parseInputDatesAsUTC = true;
pg.types.setTypeParser(pg.types.builtins.TIMESTAMP, function (val) {
    return val === null ? null : new Date(`${val.replace(" ", "T")}Z`);
});

// a DATE is a day without a time (e.g. the date of an invoice) - kept as `yyyy-mm-dd` instead of a Date at midnight
// in the time zone of the process, which would be another day in UTC
pg.types.setTypeParser(pg.types.builtins.DATE, function (val) {
    return val;
});

// Parse decimals/numerics to JS numbers instead of strings
pg.types.setTypeParser(1700, function (val) {
    return val === null ? null : parseFloat(val);
});

// a BIGINT (also the result of a COUNT) as a number instead of a string - one beyond the safe integers stays a string, as
// a number would lose digits
pg.types.setTypeParser(pg.types.builtins.INT8, function (val) {
    const value = Number(val);
    return Number.isSafeInteger(value) ? value : val;
});

/**
 * attempts to reconnect to the database (on an existing pool)
 */
export function reconnect(): Pool | null {
    const currentPool = initializePool();
    try {
        currentPool.query(format("USE %I", config.database.connection.name));
        return currentPool
    } catch(error) {
        console.log("error during pool reconnect", error);
        return null
    }
}

/**
 * gets a connection from the pool
 * must be released after use
 */
export async function connect(): Promise<PoolClient> {
    const currentPool = initializePool();
    return await currentPool.connect();
}

/**
 * anything queries can be sent with - the pool, or a client of it that runs a transaction
 */
export type Queryable = Pool | PoolClient;

/**
 * runs the queries of `callback` on a client of their own within a transaction - committed when it resolves, rolled back when it throws
 */
export async function transaction<T>(
    callback: (client: PoolClient) => Promise<T>
): Promise<T> {
    const client = await connect();
    try {
        await client.query("BEGIN");
        const result = await callback(client);
        await client.query("COMMIT");
        return result;
    } catch (error) {
        await client.query("ROLLBACK");
        throw error;
    } finally {
        client.release();
    }
}

/**
 * creates a single database client connection
 */
export async function createConnection(connectionOptions: DatabaseClientConnectionOptions): Promise<Client> {
    const connection = new pg.Client({ options: "-c timezone=UTC", ssl: config.database.connection.ssl, ...connectionOptions });
    return await connection.connect();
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
