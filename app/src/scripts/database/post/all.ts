import type { PostRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PostRaw[] | null> {
    const result = await connection.query<PostRaw>("SELECT * FROM post");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getFeatured(): Promise<PostRaw[] | null> {
    const result = await connection.query<PostRaw>(
        "SELECT * FROM post WHERE featured = $1", [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}
