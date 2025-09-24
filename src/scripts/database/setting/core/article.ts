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
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "article"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "article") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(articleData: SettingCoreArticle): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(articleData), "core", "article"]
    );
}
