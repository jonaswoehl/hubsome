import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Theme[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM theme");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Theme | null>}
 */
async function getActive() {
    const [rows] = await connection.query(
        "SELECT * FROM theme WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {boolean} active
 * @returns {Promise<void>}
 */
async function setActive(active) {
    await connection.query("UPDATE theme SET active=?", [active]);
}

export { get, getActive, setActive };
