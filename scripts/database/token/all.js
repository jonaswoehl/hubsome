import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Token[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM token");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<void>}
 */
async function clearExpired() {
    await connection.query("DELETE FROM token WHERE NOW() >= expires_at");
}

export { get, clearExpired };
