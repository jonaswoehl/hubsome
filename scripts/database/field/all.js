import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Field[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM field");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<import("@hubsome/types").Field[] | null>}
 */
async function getByResource(resource) {
    const [rows] = await connection.query(
        "SELECT * FROM field WHERE resource=?",
        [resource]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByResource };
