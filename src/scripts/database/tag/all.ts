import type { TagRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TagRaw[] | null> {
    const [rows] = await connection.query<TagRaw[]>("SELECT * FROM tag");
    return rows.length > 0 ? rows : null;
}

export async function getExternal(): Promise<TagRaw[] | null> {
    const [rows] = await connection.query<TagRaw[]>(
        "SELECT * FROM tag WHERE internal=?",
        [false]
    );
    return rows.length > 0 ? rows : null;
}

export async function getInternal(): Promise<TagRaw[] | null> {
    const [rows] = await connection.query<TagRaw[]>(
        "SELECT * FROM tag WHERE internal=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}
