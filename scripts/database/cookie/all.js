import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Cookie[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM cookie");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Cookie[] | null>}
 */
async function getByType(type) {
    const [rows] = await connection.query("SELECT * FROM cookie WHERE type=?", [
        type
    ]);
    return rows.length > 0 ? rows : null;
}

export { get, getByType };
