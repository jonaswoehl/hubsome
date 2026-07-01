import type { TagRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<TagRaw[] | null> {
    const result = await connection.query<TagRaw>("SELECT * FROM tag");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getExternal(): Promise<TagRaw[] | null> {
    const result = await connection.query<TagRaw>(
        "SELECT * FROM tag WHERE internal = $1",
        [false]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getInternal(): Promise<TagRaw[] | null> {
    const result = await connection.query<TagRaw>(
        "SELECT * FROM tag WHERE internal = $1",
        [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}
