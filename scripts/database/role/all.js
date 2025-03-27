import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Role[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM role");
    return rows.length > 0 ? rows : null;
}

export { get };
