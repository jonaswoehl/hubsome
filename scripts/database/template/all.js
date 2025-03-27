import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Template[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM template");
    return rows.length > 0 ? rows : null;
}

export { get };
