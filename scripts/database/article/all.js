import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM article");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM article WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getActive };
