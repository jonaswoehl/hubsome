import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Script[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM script");
    return rows.length > 0 ? rows : null;
}

export { get };
