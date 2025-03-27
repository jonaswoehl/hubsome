import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Membership[] | null>}
 */
async function get() {
    const [rows] = await connection.query(
        "SELECT * FROM membership ORDER BY name ASC"
    );
    return rows.length > 0 ? rows : null;
}

export { get };
