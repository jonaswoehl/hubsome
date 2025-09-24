import type { ResourceUUID, SettingCoreSecurity, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreSecurity {
    session: SettingCoreSecurity["session"];
    token: SettingCoreSecurity["token"];
    constructor() {
        this.session = {
            general: {
                secret: "session_cookie_secret",
                key: "session",
                window: 28800000
            },
            api: {
                window: 60000
            },
            signin: {
                token: {
                    window: 7200000,
                    window_offset: 20000
                }
            }
        };
        this.token = {
            length: 32
        };
    }
}

export async function get(): Promise<SettingCoreSecurity | null> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "security"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "security") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreSecurity,
    userUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "security"]
    );
}
