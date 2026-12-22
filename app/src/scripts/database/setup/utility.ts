import type { DatabaseTableDefinition, DatabaseTableSizeDataset } from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import type { QueryResult } from "pg";

/**
 * the length of a column of the type `VARCHAR(n)` in the definition of a table, e.g. to check a text before it is
 * written - throws for a column without one, so a definition that changed is noticed on the start
 */
export function getColumnLength(definition: Pick<DatabaseTableDefinition, "column">, column: string): number {
    const length = Number(/^VARCHAR\((\d+)\)$/i.exec(definition.column[column]?.type ?? "")?.[1]);
    if (!length) {
        throw `the column ${column} has no length`;
    }
    return length;
}

export async function getColumn(
    tableName: string
): Promise<string[]> {
    const result = await connection.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_name = $1 AND table_schema = 'public'", [tableName]);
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
        "SELECT relname AS name, pg_total_relation_size(relid)::int AS size, n_live_tup::int AS amount FROM pg_stat_user_tables WHERE schemaname = 'public' AND relname = $1",
        [tableName]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getTableAllSize(): Promise<DatabaseTableSizeDataset[]> {
    const result = await connection.query<DatabaseTableSizeDataset>(
        "SELECT relname AS name, pg_total_relation_size(relid)::int AS size, n_live_tup::int AS amount FROM pg_stat_user_tables WHERE schemaname = 'public' ORDER BY relname"
    );
    return result.rows;
}
