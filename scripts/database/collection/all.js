import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Collection[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM collection");
    return rows.length > 0 ? rows : null;
}

export {
    get
}