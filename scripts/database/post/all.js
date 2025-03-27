import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Post[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM post");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Post[] | null>}
 */
async function getFeatured() {
    const [rows] = await connection.query(
        "SELECT * FROM post WHERE featured=true"
    );
    return rows.length > 0 ? rows : null;
}

export { get, getFeatured };
