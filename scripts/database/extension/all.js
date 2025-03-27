import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Extension>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM extension");
    return rows.length > 0 ? rows : null;
}

export { get };
