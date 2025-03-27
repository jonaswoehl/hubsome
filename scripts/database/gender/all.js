import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Gender[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM gender");
    return rows.length > 0 ? rows : null;
}

export { get };
