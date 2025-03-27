import connection from "../../setup/connection.js";

class Init {
    constructor() {
        this.routes = null;
        this.active = true;
    }
}

/**
 *
 * @returns {Promise<import("@hubsome/types").SettingCoreRouter>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM setting WHERE kind=? AND type=?",
        ["core", "router"]
    );
    return rows.length > 0 ? JSON.parse(rows.at(0).data) : null;
}

export { Init, get };
