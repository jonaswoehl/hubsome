import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Component[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM component");
    return rows.length > 0 ? rows : null;
}

export { get };
