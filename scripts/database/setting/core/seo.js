import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.robots = {
            rules: [new RobotsRule()]
        };
    }
}

class RobotsRule {
    constructor() {
        this.user_agent = "*";
        this.allow = ["/"];
        this.disallow = null;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreSEO>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "seo"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreSEO} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns
 */
async function update(data, userUuid) {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "seo"]
    );
}

export { Init, RobotsRule, get, update };
