import type {
    SettingCoreSEO,
    RobotRule,
    ResourceUUID,
    SettingRaw
} from "@src/types/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { resolve } from "@src/scripts/shared/issuer.js";

export class Init implements SettingCoreSEO {
    robots: SettingCoreSEO["robots"];
    feed: NonNullable<SettingCoreSEO["feed"]>;
    ai: SettingCoreSEO["ai"];
    constructor() {
        this.robots = {
            rules: [new RobotsRule()]
        };
        // the feeds list public posts only
        this.feed = {
            active: true
        };
        // llms.txt lists what the sitemap lists anyway, the mcp server is only named when asked to
        this.ai = {
            llms: {
                active: true,
                summary: null
            },
            catalog: {
                active: true,
                mcp: false
            }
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
    const result = await connection.query<SettingRaw>(
        "SELECT * FROM setting WHERE kind = $1 AND type = $2",
        ["core", "seo"]
    );
    const settingRow = result.rows.at(0);
    if (!settingRow?.data || settingRow.type !== "seo") {
        throw "can not find setting data";
    }
    const { data } = settingRow;
    return data;
}

export async function update(
    data: SettingCoreSEO,
    userUuid?: ResourceUUID | null
): Promise<void> {
    userUuid = resolve(userUuid, "updated_by");
    await connection.query(
        "UPDATE setting SET data = $1, updated_by = $2 WHERE kind = $3 AND type = $4",
        [data, userUuid, "core", "seo"]
    );
}
