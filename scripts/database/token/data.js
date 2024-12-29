import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @param {string} token
 * @returns {Promise<void>}
 */
function destroy(resource, token) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "DELETE FROM token WHERE resource=? AND token=?",
                values: [resource, token],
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} tokenUuid 
 * @returns {Promise<import("@hubsome/types").Token | null>}
 */
function get(tokenUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM token WHERE uuid=?",
                values: [tokenUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    resolve(results[0]);
                }
            }
        );
    });
}

/**
 * 
 * @param {string} token 
 * @returns {Promise<import("@hubsome/types").Token | null>}
 */
function getByToken(token) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM token WHERE token=?",
                values: [token],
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
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid 
 * @param {string} token 
 * @param {object | null} config 
 * @param {Date} expiresAt 
 * @returns {Promise<void>}
 */
function register(resource, resourceUuid, token, config, expiresAt) {
    return new Promise(function (resolve, reject) {
        let uuid = shared.uuid.create();
        if (config !== null && typeof config == "object") {
            config = JSON.stringify(config);
        }
        connection.query(
            {
                sql: "INSERT INTO token (uuid, resource, resource_uuid, token, config, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
                values: [
                    uuid,
                    resource,
                    resourceUuid,
                    token,
                    config,
                    expiresAt,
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

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} tokenUuid 
 * @returns {Promise<void>}
 */
function remove(tokenUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "DELETE FROM token WHERE uuid=?",
                values: [tokenUuid],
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

/**
 * 
 * @param {string} token 
 * @param {import("@hubsome/types").ResourceIdentifier} resource 
 * @returns {Promise<void>}
 */
function verify(token, resource) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql:
                    "SELECT EXISTS(SELECT * FROM token WHERE token=?" +
                    (resource !== undefined ? " AND resource=?)" : ")"),
                values: [token, resource],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    // if a matching token was found, the array length is > 0
                    if (
                        results.length > 0 &&
                        results[0][Object.keys(results[0])[0]] == true
                    ) {
                        resolve();
                    } else {
                        // reject into catch statement if no matching token was found
                        reject();
                    }
                }
            }
        );
    });
}

export { destroy, get, getByToken, register, remove, verify };
