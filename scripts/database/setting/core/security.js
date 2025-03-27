import connection from "../../setup/connection.js";

class Init {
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

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreSecurity>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "security"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreSecurity} data
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function update(data, userUuid) {
    await connection.query(
        "UPDATE setting SET data=?, updated_by=? WHERE kind=? AND type=?",
        [JSON.stringify(data), userUuid, "core", "security"]
    );
}

export { Init, get, update };
