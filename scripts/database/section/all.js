import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Section[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM section");
    return rows.length > 0 ? rows : null;
}

export { get };
