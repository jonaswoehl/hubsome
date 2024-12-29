import connection from "../setup/connection.js";
import * as event from "../event/index.js";
import * as token from "../token/index.js";
const database = {
    event: event,
    token: token,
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
function create(name, resource, resourceUuid, message, userUuid) {
    return new Promise(async function (resolve, reject) {
        let tokenUuid = shared.uuid.create();
        let shareUuid = shared.uuid.create();
        let token = shared.token.create(4);
        await database.token.data.register(
            "share",
            shareUuid,
            token,
            null,
            null
        );
        let tokenData = await database.token.data.getByToken(token);
        connection.query(
            {
                sql: "INSERT INTO share (uuid, name, resource, resource_uuid, message, token_uuid, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
                values: [
                    shareUuid,
                    name,
                    resource,
                    resourceUuid,
                    message,
                    tokenData.uuid,
                    userUuid,
                ],
            },
            async function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    await event.data.create("share", shareUuid, "create");
                    resolve();
                }
            }
        );
    });
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} shareUuid
 * @returns {Promise<import("@hubsome/types").Share>}
 */
function get(shareUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM share WHERE uuid=?",
                values: [shareUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    if (results.length > 0) {
                        resolve(results[0]);
                    } else {
                        resolve(null);
                    }
                }
            }
        );
    });
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} shareUuid 
 * @returns {Promise<void>}
 */
function remove(shareUuid) {
    return new Promise(async function (resolve, reject) {
        let shareData = await get(shareUuid);
        connection.query(
            {
                sql: "DELETE FROM share WHERE uuid=?",
                values: [shareUuid],
            },
            async function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    await database.token.data.remove(shareData.token_uuid);
                    resolve();
                }
            }
        );
    });
}

export { get, create, remove };
