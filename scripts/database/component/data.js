import connection from "../setup/connection.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} componentUuid
 * @returns {Promise<import("@hubsome/types").Component | null>}
 */
async function get(componentUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM component WHERE uuid=?",
        [componentUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

export { get };
