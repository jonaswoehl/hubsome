import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.relationship = {
            parent: {
                inherit: true,
                overwrite: true
            }
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreArticle>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "article"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreArticle} articleData
 * @returns {Promise<void>}
 */
async function update(articleData) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(articleData), "core", "article"]
    );
}

export { Init, get, update };
