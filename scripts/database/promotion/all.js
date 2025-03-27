import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Promotion[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM promotion");
    return rows.length > 0 ? rows : null;
}

export { get };
