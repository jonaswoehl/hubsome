import type { SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<SettingRaw[]> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting"
    );
    return rows;
}
