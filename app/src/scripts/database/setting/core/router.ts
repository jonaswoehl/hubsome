import type { ResourceUUID, SettingCoreRouter, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";
import { mergeDeep } from "@src/scripts/shared/object.js";

export class Init implements SettingCoreRouter {
    routes: SettingCoreRouter["routes"];
    active: SettingCoreRouter["active"];
    automatic: SettingCoreRouter["automatic"];
    constructor() {
        this.routes = null;
        this.active = true;
        this.automatic = {
            active: true,
            http_status: 301
        };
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
    return mergeDeep<SettingCoreRouter>(new Init(), settingRow.data);
}

export async function update(
    data: SettingCoreRouter,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "router"]
    );
}
