import type { SettingCoreArticle, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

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

export async function update(articleData: SettingCoreArticle): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [articleData, "core", "article"]
    );
}
