import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Resource[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM resource");
    return rows.length > 0 ? rows : null;
}

export { get };
