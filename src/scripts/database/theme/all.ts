import type { ThemeRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ThemeRaw[] | null> {
    const [rows] = await connection.query<ThemeRaw[]>("SELECT * FROM theme");
    return rows.length > 0 ? rows : null;
}

export async function getActive(): Promise<ThemeRaw[] | null> {
    const [rows] = await connection.query<ThemeRaw[]>(
        "SELECT * FROM theme WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

export async function setActive(active: boolean): Promise<void> {
    await connection.query("UPDATE theme SET active=?", [active]);
}
