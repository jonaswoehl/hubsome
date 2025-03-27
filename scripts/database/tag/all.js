import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Tag[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM tag");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Tag[] | null>}
 */
async function getExternal() {
    const [rows] = await connection.query(
        "SELECT * FROM tag WHERE internal=?",
        [false]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Tag[] | null>}
 */
async function getInternal() {
    const [rows] = await connection.query(
        "SELECT * FROM tag WHERE internal=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getExternal, getInternal };
