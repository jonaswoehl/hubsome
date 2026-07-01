import type { PageRaw, PageRawTemplate, ResourceIdentifier } from "@types";

import format from "pg-format";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(
    resourceCode?: ResourceIdentifier
): Promise<(PageRaw | PageRawTemplate)[] | null> {
    const result = await connection.query<(PageRaw | PageRawTemplate)>(
        format("SELECT * FROM %I", resourceCode ?? "page")
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getPublic(): Promise<
    (PageRaw | PageRawTemplate)[] | null
> {
    const result = await connection.query<(PageRaw | PageRawTemplate)>(
        "SELECT * FROM page WHERE published = $1 AND restricted = $2",
        [true, false]
    );
    return result.rows.length > 0 ? result.rows : null;
}
