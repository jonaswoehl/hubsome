import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode
 * @returns {Promise<object[] | null>}
 */
async function get(resourceCode) {
    const [rows] = await connection.query("SELECT * FROM ??", [resourceCode]);
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode
 * @returns {Promise<object[] | null>}
 */
async function clear(resourceCode) {
    const [rows] = await connection.query("TRUNCATE ??", [resourceCode]);
    return rows.length > 0 ? rows : null;
}

export { get, clear };
