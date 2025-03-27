import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Guest[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM guest");
    return rows.length > 0 ? rows : null;
}

export { get };
