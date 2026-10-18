import type { ResourceUUID, SettingCoreSecurity, SettingRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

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
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "security"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "security") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreSecurity,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "security"]
    );
}
