import type { ArticleRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ArticleRaw[] | null> {
    const [rows] = await connection.query<ArticleRaw[]>(
        "SELECT * FROM article"
    );
    return rows.length > 0 ? rows : null;
}

export async function getActive(): Promise<ArticleRaw[] | null> {
    const [rows] = await connection.query<ArticleRaw[]>(
        "SELECT * FROM article WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}
