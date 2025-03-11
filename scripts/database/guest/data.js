import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Guest} guestData
 * @returns {Promise<void>}
 */
function create(guestData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            gender_uuid = null,
            first_name = null,
            last_name = null,
            email = null,
            config = null,
            session_id
        } = guestData;
        if (!session_id || typeof session_id !== "string") {
            throw "no or invalid session id provided"
        }
        connection.query(
            {
                sql: "INSERT INTO guest (uuid, gender_uuid, first_name, last_name, email, config, session_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                values: [
                    uuid,
                    gender_uuid,
                    first_name,
                    last_name,
                    email,
                    JSON.stringify(config),
                    session_id
                ]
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
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<import("@hubsome/types").Guest | null>}
 */
function get(guestUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM guest WHERE uuid=?",
                values: [guestUuid],
            },
            function (error, results, fields) {
                if (error) {
                    reject(error);
                } else {
                    if (results.length > 0) {
                        resolve(results.at(0));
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
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<import("@hubsome/types").Guest | null>}
 */
function getBySessionId(sessionId) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM guest WHERE session_id=?",
                values: [sessionId],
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
 * @param {import("@hubsome/types").ResourceUUID} guestUuid
 * @returns {Promise<void>}
 */
function clear(guestUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "DELETE FROM guest WHERE uuid=?",
                values: [guestUuid],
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
 * @param {import("@hubsome/types").SessionId} sessionId
 * @returns {Promise<void>}
 */
function clearBySessionId(sessionId) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "DELETE FROM guest WHERE session_id=?",
                values: [sessionId],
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

export { create, get, getBySessionId, clear, clearBySessionId }