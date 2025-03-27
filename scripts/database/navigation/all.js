import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Navigation[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM navigation");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").Navigation["type"]} type
 * @returns {Promise<import("@hubsome/types").Navigation[] | null>}
 */
async function getByType(type) {
    const [rows] = await connection.query(
        "SELECT * FROM navigation WHERE type=?",
        [type]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByType };
