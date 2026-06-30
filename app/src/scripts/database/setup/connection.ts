import type { DatabaseConnectionOptions } from "@types";
import pg from "pg";

import * as config from "../../../config.js";

export const connectionOptions: DatabaseConnectionOptions = {
    connectionLimit: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password,
    typeCast: null as any
};

export const pgPool = new pg.Pool({
    max: 5,
    host: config.database.connection.host,
    database: config.database.connection.name,
    port: config.database.connection.port,
    user: config.database.connection.user,
    password: config.database.connection.password
});

// Parse decimals/numerics to JS numbers instead of strings
pg.types.setTypeParser(1700, function (val) {
    return val === null ? null : parseFloat(val);
});

// JSON parser helper to auto-parse config and data columns
function castRows(rows: any[]) {
    if (!rows) return rows;
    for (const row of rows) {
        if (!row) continue;
        for (const key of ["config", "data", "sess"]) {
            if (key in row && typeof row[key] === "string") {
                try {
                    row[key] = JSON.parse(row[key]);
                } catch (e) {
                    // ignore if not valid JSON string
                }
            }
        }
    }
    return rows;
}

export function rewriteQuery(
    sql: string,
    values?: any[]
): { query: string; values: any[] } {
    let parsedSql = sql.trim();
    const vals = values ? [...values] : [];

    // 1. Meta-query translations
    if (/^SHOW\s+TABLES$/i.test(parsedSql)) {
        return {
            query: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`,
            values: []
        };
    }
    if (/^SHOW\s+TABLES\s+LIKE\s+\?$/i.test(parsedSql)) {
        return {
            query: `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE $1`,
            values: vals
        };
    }
    if (/^SHOW\s+COLUMNS\s+FROM\s+\?\?\s+LIKE\s+\?$/i.test(parsedSql)) {
        const tableName = vals[0];
        const columnName = vals[1];
        return {
            query: `SELECT column_name AS "Field", data_type AS "Type", is_nullable AS "Null", column_default AS "Default" FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2`,
            values: [tableName, columnName]
        };
    }
    if (/^SHOW\s+COLUMNS\s+FROM\s+\?\?$/i.test(parsedSql)) {
        const tableName = vals[0];
        return {
            query: `SELECT column_name AS "Field", data_type AS "Type", is_nullable AS "Null", column_default AS "Default" FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1`,
            values: [tableName]
        };
    }
    if (/^DROP\s+DATABASE\s+IF\s+EXISTS\s+\?\?$/i.test(parsedSql)) {
        const dbName = vals[0];
        return {
            query: `DROP DATABASE IF EXISTS "${dbName.replace(/"/g, '""')}"`,
            values: []
        };
    }
    if (/^CREATE\s+DATABASE\s+(IF\s+NOT\s+EXISTS\s+)?\?\?/i.test(parsedSql)) {
        const dbName = vals[0];
        return {
            query: `CREATE DATABASE "${dbName.replace(/"/g, '""')}"`,
            values: []
        };
    }
    if (/^ALTER\s+DATABASE\s+\?\?/i.test(parsedSql)) {
        return {
            query: `SELECT 1`,
            values: []
        };
    }
    if (/^USE\s+\?\?/i.test(parsedSql)) {
        return {
            query: `SELECT 1`,
            values: []
        };
    }
    if (/^RENAME\s+TABLE\s+\?\?\s+TO\s+\?\?$/i.test(parsedSql)) {
        const oldName = vals[0];
        const newName = vals[1];
        return {
            query: `ALTER TABLE "${oldName.replace(/"/g, '""')}" RENAME TO "${newName.replace(/"/g, '""')}"`,
            values: []
        };
    }
    if (/^DROP\s+TABLE\s+\?\?$/i.test(parsedSql)) {
        const tableName = vals[0];
        return {
            query: `DROP TABLE "${tableName.replace(/"/g, '""')}"`,
            values: []
        };
    }
    if (/^TRUNCATE\s+\?\?$/i.test(parsedSql)) {
        const tableName = vals[0];
        return {
            query: `TRUNCATE "${tableName.replace(/"/g, '""')}"`,
            values: []
        };
    }
    if (/^INSERT\s+INTO\s+\?\?\s+SET\s+\?$/i.test(parsedSql)) {
        const tableName = vals[0];
        const obj = vals[1];
        const keys = Object.keys(obj);
        const colNames = keys.map((k) => `"${k.replace(/"/g, '""')}"`).join(", ");
        const placeholders = keys.map((_, idx) => `$${idx + 1}`).join(", ");
        const finalValues = keys.map((k) => {
            const val = obj[k];
            return typeof val === "object" && val !== null && !(val instanceof Date)
                ? JSON.stringify(val)
                : val;
        });
        return {
            query: `INSERT INTO "${tableName.replace(/"/g, '""')}" (${colNames}) VALUES (${placeholders})`,
            values: finalValues
        };
    }
    if (!parsedSql.includes("?")) {
        return {
            query: parsedSql.replace(/`/g, '"'),
            values: vals
        };
    }

    // 2. Generic parameter rewrite (? / ??)
    let newSql = "";
    let valIndex = 0;
    let pgValIndex = 1;
    const finalValues: any[] = [];

    let idx = 0;
    while (idx < parsedSql.length) {
        if (parsedSql[idx] === "?" && parsedSql[idx + 1] === "?") {
            const ident = vals[valIndex++];
            newSql += `"${ident.replace(/"/g, '""')}"`;
            idx += 2;
        } else if (parsedSql[idx] === "?") {
            newSql += `$${pgValIndex++}`;
            const val = vals[valIndex++];
            finalValues.push(
                typeof val === "object" && val !== null && !(val instanceof Date)
                    ? JSON.stringify(val)
                    : val
            );
            idx += 1;
        } else {
            newSql += parsedSql[idx];
            idx += 1;
        }
    }

    // Replace backticks with double quotes
    newSql = newSql.replace(/`/g, '"');

    // Rewrite DELETE with LIMIT (like resource_has_resource/data.ts)
    if (
        /^\s*DELETE\s+FROM\s+/i.test(newSql) &&
        /\s+LIMIT\s+(\$\d+|\d+)\s*$/i.test(newSql)
    ) {
        const match = newSql.match(
            /^\s*DELETE\s+FROM\s+(\w+|"[^"]+")\s+WHERE\s+(.*?)\s+LIMIT\s+(\$\d+|\d+)\s*$/i
        );
        if (match) {
            const table = match[1];
            const where = match[2];
            const limitVal = match[3];
            newSql = `WITH to_delete AS (SELECT id FROM ${table} WHERE ${where} LIMIT ${limitVal}) DELETE FROM ${table} WHERE id IN (SELECT id FROM to_delete)`;
        }
    }

    return {
        query: newSql,
        values: finalValues
    };
}

const poolWrapper = {
    async query<T = any>(sql: string, values?: any[]): Promise<[T, any]> {
        const { query, values: parsedValues } = rewriteQuery(sql, values);
        try {
            const res = await pgPool.query(query, parsedValues);
            if (res.command === "SELECT") {
                const rows = castRows(res.rows);
                return [rows as unknown as T, res.fields];
            } else {
                const mockHeader = {
                    affectedRows: res.rowCount ?? 0,
                    insertId: 0
                };
                return [mockHeader as unknown as T, res.fields];
            }
        } catch (err: any) {
            // Already exists error for databases
            if (err.code === "42P04") {
                return [[] as unknown as T, null];
            }
            throw err;
        }
    },
    on(event: string, callback: (...args: any[]) => void) {
        if (["connect", "acquire", "error"].includes(event)) {
            pgPool.on(event as any, callback);
        }
        return this;
    }
};

export default poolWrapper;

export function reconnect(): any {
    return poolWrapper;
}

class ClientConnectionWrapper {
    private client: pg.Client;
    constructor(configOptions: any) {
        this.client = new pg.Client({
            host: configOptions.host,
            port: configOptions.port,
            user: configOptions.user,
            password: configOptions.password,
            database: configOptions.database
        });
    }
    async connect() {
        await this.client.connect();
    }
    async query<T = any>(sql: string, values?: any[]): Promise<[T, any]> {
        const { query, values: parsedValues } = rewriteQuery(sql, values);
        try {
            const res = await this.client.query(query, parsedValues);
            if (res.command === "SELECT") {
                const rows = castRows(res.rows);
                return [rows as unknown as T, res.fields];
            } else {
                const mockHeader = {
                    affectedRows: res.rowCount ?? 0,
                    insertId: 0
                };
                return [mockHeader as unknown as T, res.fields];
            }
        } catch (err: any) {
            if (err.code === "42P04") {
                return [[] as unknown as T, null];
            }
            throw err;
        }
    }
    async end() {
        await this.client.end();
    }
}

export async function connect(): Promise<any> {
    const client = new pg.Client({
        host: config.database.connection.host,
        database: config.database.connection.name,
        port: config.database.connection.port,
        user: config.database.connection.user,
        password: config.database.connection.password
    });
    await client.connect();
    return {
        async query<T = any>(sql: string, values?: any[]): Promise<[T, any]> {
            const { query, values: parsedValues } = rewriteQuery(sql, values);
            const res = await client.query(query, parsedValues);
            if (res.command === "SELECT") {
                const rows = castRows(res.rows);
                return [rows as unknown as T, res.fields];
            } else {
                const mockHeader = {
                    affectedRows: res.rowCount ?? 0,
                    insertId: 0
                };
                return [mockHeader as unknown as T, res.fields];
            }
        },
        async release() {
            await client.end();
        },
        async end() {
            await client.end();
        }
    };
}

export async function disconnect(): Promise<void> {
    await pgPool.end();
}

export async function createConnection(options: any): Promise<any> {
    const wrapper = new ClientConnectionWrapper(options);
    await wrapper.connect();
    return wrapper;
}
