import type { SettingCoreSocial, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreSocial {
    facebook: SettingCoreSocial["facebook"];
    linkedin: SettingCoreSocial["linkedin"];
    youtube: SettingCoreSocial["youtube"];
    website: SettingCoreSocial["website"];
    constructor() {
        this.facebook = {
            url: "https://facebook.com"
        };
        this.linkedin = {
            url: "https://linkedin.com"
        };
        this.youtube = {
            url: "https://youtube.com"
        };
        this.website = {
            url: "https://example.com"
        };
    }
}

export async function get(): Promise<SettingCoreSocial> {
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "social"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "social") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(socialData: SettingCoreSocial): Promise<void> {
    await connection.query(
        "UPDATE setting SET data = $1 WHERE kind = $2 AND type = $3",
        [socialData, "core", "social"]
    );
}
