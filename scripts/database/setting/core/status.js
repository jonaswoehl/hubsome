import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.maintenance = {
            active: false
        };
        this.setup = {
            complete: false
        };
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreStatus>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "status"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

/**
 *
 * @param {import("@hubsome/types").SettingCoreStatus} data
 * @returns {Promise<void>}
 */
async function update(data) {
    await connection.query(
        "UPDATE setting SET data=? WHERE kind=? AND type=?",
        [JSON.stringify(data), "core", "status"]
    );
}

/**
 *
 * @param {boolean} complete
 * @returns {Promise<void>}
 */
async function updateSetupComplete(complete) {
    const data = await get();
    data.setup.complete = complete;
    await update(data);
}

export { Init, updateSetupComplete, get };
