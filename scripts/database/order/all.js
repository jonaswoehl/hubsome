import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Order[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM `order`");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<import("@hubsome/types").Order[] | null>}
 */
async function getByResource(resource, resourceUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM `order` WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByResource };
