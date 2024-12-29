import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} unitUuid
 * @returns {Promise<import("@hubsome/types").Unit>}
 */
function get(unitUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM unit WHERE uuid=?",
                values: [unitUuid],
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
 * @param {import("@hubsome/types").Unit} unitData
 * @returns {Promise<void>}
 */
function create(unitData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = createUuid(),
            name,
            type,
            symbol,
            created_by,
        } = unitData;
        connection.query(
            {
                sql: "INSERT INTO unit (uuid, name, type, symbol, created_by) VALUES (?, ?, ?, ?, ?)",
                values: [uuid, name, type, symbol, created_by],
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
 * @param {import("@hubsome/types").Unit} unitData
 * @returns {Promise<void>}
 */
function update(unitData) {
    return new Promise(function (resolve, reject) {
        const { uuid, name, type, symbol, updated_by } = unitData;
        connection.query(
            {
                sql: "UPDATE unit SET name=?, type=?, symbol=?, updated_by=? WHERE uuid=?",
                values: [name, type, symbol, updated_by, uuid],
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
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
function remove(uuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "DELETE FROM unit WHERE uuid=?",
                values: [uuid],
            },
            function (error) {
                if (error) {
                    reject(error);
                } else {
                    resolve();
                }
            }
        );
    });
}

export { get, create, update, remove };
