import type { ResourceUUID, SettingCoreArticle, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingCoreArticle {
    relationship: SettingCoreArticle["relationship"];
    constructor() {
        this.relationship = {
            parent: {
                inherit: true,
                overwrite: true
            }
        };
    }
}

export async function get(): Promise<SettingCoreArticle> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "article"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "article") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    articleData: SettingCoreArticle,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [articleData, userUuid, "core", "article"]
    );
}
