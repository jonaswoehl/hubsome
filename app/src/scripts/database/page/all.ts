import type { PageRaw, PageRawTemplate, ResourceIdentifier } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(
    resourceCode?: ResourceIdentifier
): Promise<(PageRaw | PageRawTemplate)[] | null> {
    const [rows] = await connection.query<(PageRaw | PageRawTemplate)[]>(
        "SELECT * FROM ??",
        [resourceCode ?? "page"]
    );
    return rows.length > 0 ? rows : null;
}

export async function getPublic(): Promise<
    (PageRaw | PageRawTemplate)[] | null
> {
    const [rows] = await connection.query<(PageRaw | PageRawTemplate)[]>(
        "SELECT * FROM page WHERE published=? AND restricted=?",
        [true, false]
    );
    return rows.length > 0 ? rows : null;
}
