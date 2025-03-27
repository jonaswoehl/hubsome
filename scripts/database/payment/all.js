import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Payment[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM payment");
    return rows.length > 0 ? rows : null;
}

export { get };
