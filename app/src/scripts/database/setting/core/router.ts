import type { SettingCoreRouter, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreRouter {
    routes: SettingCoreRouter["routes"];
    active: SettingCoreRouter["active"];
    constructor() {
        this.routes = null;
        this.active = true;
    }
}

export async function get(): Promise<SettingCoreRouter> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "router"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "router") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}
