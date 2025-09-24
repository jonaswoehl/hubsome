import type { PostRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PostRaw[] | null> {
    const [rows] = await connection.query<PostRaw[]>("SELECT * FROM post");
    return rows.length > 0 ? rows : null;
}

export async function getFeatured(): Promise<PostRaw[] | null> {
    const [rows] = await connection.query<PostRaw[]>(
        "SELECT * FROM post WHERE featured=true"
    );
    return rows.length > 0 ? rows : null;
}
