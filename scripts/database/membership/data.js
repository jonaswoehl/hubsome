import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

function create(name, descriptionExternal, descriptionInternal, userUuid) {
    return new Promise(function (resolve, reject) {
        let uuid = shared.uuid.create();
        connection.query(
            {
                sql: "INSERT INTO membership (uuid, name, description_external, description_internal, created_by) VALUES (?, ?, ?, ?, ?)",
                values: [
                    uuid,
                    name,
                    descriptionExternal,
                    descriptionInternal,
                    userUuid,
                ],
            },
            async function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} membershipUuid 
 * @returns {Promise<import("@hubsome/types").Membership | null>}
 */
function get(membershipUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM membership WHERE uuid=?",
                values: [membershipUuid],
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

function update(
    membershipUuid,
    name,
    descriptionExternal,
    descriptionInternal,
    userUuid
) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "UPDATE membership SET name=?, description_external=?, description_internal=?, updated_by=? WHERE uuid=?",
                values: [
                    name,
                    descriptionExternal,
                    descriptionInternal,
                    userUuid,
                    membershipUuid,
                ],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

export {
    create,
    get,
    update,
};
