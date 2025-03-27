import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Country[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM country");
    return rows.length > 0 ? rows : null;
}

export { get };
