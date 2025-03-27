import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resourceCode
 * @returns {Promise<import("@hubsome/types").Page[] | null>}
 */
async function get(resourceCode) {
    const [rows] = await connection.query("SELECT * FROM ??", [
        resourceCode ?? "page"
    ]);
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @returns {Promise<import("@hubsome/types").Page[] | null>}
 */
async function getPublic() {
    const [rows] = await connection.query(
        "SELECT * FROM page WHERE published=? AND restricted=?",
        [true, false]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getPublic };
