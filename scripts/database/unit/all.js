import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Unit[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM unit");
    return rows.length > 0 ? rows : null;
}

export { get };
