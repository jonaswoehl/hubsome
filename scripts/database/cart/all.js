import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Cart[]>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM cart");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<import("@hubsome/types").Cart[]>}
 */
async function getByResource(resource, resourceUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM cart WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByResource };
