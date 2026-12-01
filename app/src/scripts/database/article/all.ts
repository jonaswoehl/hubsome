import type { ArticleRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ArticleRaw[] | null> {
    const result = await connection.query<ArticleRaw>(
        "SELECT * FROM article"
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getPublished(): Promise<ArticleRaw[] | null> {
    const result = await connection.query<ArticleRaw>(
        "SELECT * FROM article WHERE published = $1",
        [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}
