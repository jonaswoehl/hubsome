import type { ThemeRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ThemeRaw[] | null> {
    const result = await connection.query<ThemeRaw>("SELECT * FROM theme");
    return result.rows.length > 0 ? result.rows : null;
}

export async function getActive(): Promise<ThemeRaw[] | null> {
    const result = await connection.query<ThemeRaw>(
        "SELECT * FROM theme WHERE active = $1",
        [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function setActive(active: boolean): Promise<void> {
    await connection.query("UPDATE theme SET active = $1", [active]);
}
