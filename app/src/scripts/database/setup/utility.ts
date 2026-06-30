import type { DatabaseTableSizeDataset } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import * as config from "@src/config.js";
import type { RowDataPacket } from "@types";

export async function getColumn(
    tableName: string
): Promise<Record<string, any>[]> {
    const [rows] = await connection.query<RowDataPacket[]>(
        "SHOW COLUMNS FROM ??",
        [tableName]
    );
    return rows;
}

export async function getTableAll(): Promise<Record<string, any>[] | null> {
    const [rows] = await connection.query<RowDataPacket[]>("SHOW TABLES");
    return rows.length > 0 ? rows : null;
}

export async function getPropertyAll(): Promise<string[]> {
    const tableAll = await getTableAll();
    const propertyResource = ["file", "membership", "tag"];
    const propertyRelationship = ["children", "parent"];
    const property = [...propertyResource, ...propertyRelationship];
    if (!tableAll) {
        throw "no tables found";
    }
    for (const table of tableAll) {
        const tableName = Object.values(table)[0];
        if (!tableName) {
            throw "table name not found";
        }
        const column = await getColumn(tableName);
        for (const item of column) {
            property.push(item.Field);
        }
    }
    return [...new Set(property)];
}

export async function getTableSize(
    tableName: string
): Promise<DatabaseTableSizeDataset[] | null> {
    const [rows] = await connection.query<DatabaseTableSizeDataset[]>(
        "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=? AND TABLE_NAME=?",
        ["name", "size", config.database.connection.name, tableName]
    );
    return rows.length > 0 ? rows : null;
}

export async function getTableAllSize(): Promise<DatabaseTableSizeDataset[]> {
    const [rows] = await connection.query<DatabaseTableSizeDataset[]>(
        "SELECT TABLE_NAME AS ?, ROUND(DATA_LENGTH + INDEX_LENGTH) AS ?, TABLE_ROWS AS ? FROM information_schema.TABLES WHERE TABLE_SCHEMA=?",
        ["name", "size", "amount", config.database.connection.name]
    );
    return rows;
}
