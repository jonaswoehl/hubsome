import type {
    SettingCoreSEO,
    RobotRule,
    ResourceUUID,
    SettingRaw
} from "@src/types/index.js";

import connection from "@src/scripts/database/setup/connection.js";

export class Init implements SettingCoreSEO {
    robots: SettingCoreSEO["robots"];
    constructor() {
        this.robots = {
            rules: [new RobotsRule()]
        };
    }
}

export class RobotsRule {
    user_agent: RobotRule["user_agent"];
    allow: RobotRule["allow"];
    disallow: RobotRule["disallow"];
    constructor() {
        this.user_agent = "*";
        this.allow = ["/"];
        this.disallow = null;
    }
}

export async function get(): Promise<SettingCoreSEO> {
    const [rows] = await connection.query<SettingRaw[]>(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "seo"]
    );
    const settingRow = rows.at(0);
    if (!settingRow?.data || settingRow.type !== "seo") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreSEO,
    userUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "seo"]
    );
}
