import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM setting");
    return rows.length > 0 ? rows : null;
}

export { get };
