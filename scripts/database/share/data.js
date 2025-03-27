import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as token from "../token/index.js";
const database = {
    event: event,
    token: token
};
import * as shared from "../../shared/index.js";

/**
 *
 * @param {string} name
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @param {string} message
 * @param {import("@hubsome/types").ResourceUUID} userUuid
 * @returns {Promise<void>}
 */
async function create(name, resource, resourceUuid, message, userUuid) {
    const shareUuid = shared.uuid.create();
    const token = shared.token.create(4);
    await database.token.data.register(
        {
            resource: "share",
            resource_uuid: shareUuid,
            type: "access",
            token
        },
        null
    );
    const tokenData = await database.token.data.getByToken(token);
    await connection.query(
        "INSERT INTO share (uuid, name, resource, resource_uuid, message, token_uuid, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [
            shareUuid,
            name,
            resource,
            resourceUuid,
            message,
            tokenData.uuid,
            userUuid
        ]
    );
    await event.data.create("share", shareUuid, "create");
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} shareUuid
 * @returns {Promise<import("@hubsome/types").Share>}
 */
async function get(shareUuid) {
    const [rows] = await connection.query("SELECT * FROM share WHERE uuid=?", [
        shareUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} shareUuid
 * @returns {Promise<void>}
 */
async function remove(shareUuid) {
    const shareData = await get(shareUuid);
    await connection.query("DELETE FROM share WHERE uuid=?", [shareUuid]);
    await database.token.data.remove(shareData.token_uuid);
}

export { get, create, remove };
