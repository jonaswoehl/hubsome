import connection from "../setup/connection.js";

/**
 *
 * @returns {Promise<import("@hubsome/types").Locale[] | null>}
 */
async function get() {
    const [rows] = await connection.query("SELECT * FROM locale");
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<import("@hubsome/types").Locale[] | null>}
 */
async function getByResource(resourceUuid, resource) {
    const [rows] = await connection.query(
        "SELECT * FROM locale WHERE resource=? AND resource_uuid=?",
        [resource, resourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

export { get, getByResource };
