import connection from "../../setup/connection.js";

class Init {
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

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreSocial>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "social"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreSocial} socialData
 * @returns {Promise<void>}
 */
async function update(socialData) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(socialData), "core", "social"]
    );
}

export { Init, get, update };
