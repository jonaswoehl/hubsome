import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Backup[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM backup");
    return rows.length > 0 ? rows : null;
}

export { get };
