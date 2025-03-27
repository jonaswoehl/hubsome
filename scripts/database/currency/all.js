import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Currency[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM currency");
    return rows.length > 0 ? rows : null;
}

export { get };
