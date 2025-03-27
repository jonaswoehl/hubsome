import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Policy[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM policy");
    return rows.length > 0 ? rows : null;
}

export { get };
