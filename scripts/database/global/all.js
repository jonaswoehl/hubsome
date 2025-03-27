import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Global | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM global");
    return rows.length > 0 ? rows : null;
}

export { get };
