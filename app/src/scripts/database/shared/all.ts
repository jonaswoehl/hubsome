import type { ResourceIdentifier } from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";
import type { QueryResultRow } from "pg";

export async function get<T extends QueryResultRow>(
    resourceCode: ResourceIdentifier
): Promise<T[] | null> {
    const result = await connection.query<T>(format("SELECT * FROM %I", resourceCode));
    return result.rows.length > 0 ? result.rows : null;
}

export async function clear(resourceCode: ResourceIdentifier): Promise<void> {
    await connection.query(format("TRUNCATE %I", resourceCode));
}
