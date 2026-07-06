import type { DatabaseTableSizeDataset } from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import type { QueryResult } from "pg";

export async function getColumn(
    tableName: string
): Promise<string[]> {
    const result = await connection.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND table_schema = 'public", [tableName]);
    return result.rows.map(item => item.column_name)
}

export async function getTableAll(): Promise<string[]> {
    const result = await connection.query<{ table_name: string }>("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'");
    return result.rows.map(item => item.table_name);
}

export async function getTableSize(
    tableName: string
): Promise<DatabaseTableSizeDataset[] | null> {
    const result = await connection.query<DatabaseTableSizeDataset>(
        "SELECT TABLE_NAME AS $1, ROUND(DATA_LENGTH + INDEX_LENGTH) AS $2 FROM information_schema.TABLES WHERE TABLE_SCHEMA = $3 AND TABLE_NAME = $4",
        ["name", "size", config.database.connection.name, tableName]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getTableAllSize(): Promise<DatabaseTableSizeDataset[]> {
    const result = await connection.query<DatabaseTableSizeDataset>(
        "SELECT TABLE_NAME AS $1, ROUND(DATA_LENGTH + INDEX_LENGTH) AS $2, TABLE_ROWS AS $3 FROM information_schema.TABLES WHERE TABLE_SCHEMA = $4",
        ["name", "size", "amount", config.database.connection.name]
    );
    return result.rows;
}
