import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
async function get(cartUuid) {
    const [rows] = await connection.query("SELECT * FROM cart WHERE uuid=?", [
        cartUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} identifier
 * @returns {Promise<import("@hubsome/types").Cart>}
 */
async function getByResource(resource, resourceUuid, identifier) {
    const [rows] = await connection.query(
        "SELECT * FROM cart WHERE resource=? AND resource_uuid=? AND identifier=?",
        [resource, resourceUuid, identifier ?? null]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Cart} cartData
 * @returns {Promise<void>}
 */
async function create(cartData) {
    const {
        uuid = shared.uuid.create(),
        identifier = null,
        resource,
        resource_uuid
    } = cartData;
    await connection.query(
        "INSERT INTO cart (uuid, identifier, resource_uuid, resource) VALUES (?, ?, ?, ?)",
        [uuid, identifier, resource_uuid, resource]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function updateTimestamp(uuid) {
    await connection.query("UPDATE cart SET updated_at=NOW() WHERE uuid=?", [
        uuid
    ]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 * @returns {Promise<void>}
 */
async function remove(cartUuid) {
    await connection.query("DELETE FROM cart WHERE uuid=?", [cartUuid]);
}

export { create, get, getByResource, updateTimestamp, remove };
