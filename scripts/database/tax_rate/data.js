import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} taxRateUuid
 * @returns {Promise<import("@hubsome/types").TaxRate | null>}
 */
function get(taxRateUuid) {
    return new Promise(function (resolve, reject) {
        connection.query(
            {
                sql: "SELECT * FROM tax_rate WHERE uuid=?",
                values: [taxRateUuid],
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
 * @param {import("@hubsome/types").TaxRate} taxRateData
 * @returns {Promise<void>}
 */
function create(taxRateData) {
    return new Promise(function (resolve, reject) {
        const { uuid = createUuid(), name, rate, created_by } = taxRateData;
        connection.query(
            {
                sql: "INSERT INTO tax_rate (uuid, name, rate, created_by) VALUES (?, ?, ?, ?)",
                values: [uuid, name, rate, created_by],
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
 * @param {import("@hubsome/types").TaxRate} taxRateData
 * @returns {Promise<void>}
 */
function update(taxRateData) {
    return new Promise(function (resolve, reject) {
        const { uuid, name, rate, updated_by } = taxRateData;
        connection.query(
            {
                sql: "UPDATE tax_rate SET name=?, rate=?, updated_by=? WHERE uuid=?",
                values: [name, rate, updated_by, uuid],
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
                sql: "DELETE FROM tax_rate WHERE uuid=?",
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
