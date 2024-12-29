import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").Backup} backupData 
 * @returns {Promise<void>}
 */
function create(backupData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = createUuid(),
            file_uuid,
            name,
            resource,
            created_by
        } = backupData;
        connection.query({
            sql: "INSERT INTO backup (uuid, file_uuid, name, resource, created_by) VALUES (?, ?, ?, ?, ?)",
            values: [uuid, file_uuid, name, resource, created_by]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} backupUuid 
 * @returns {Promise<import("@hubsome/types").Backup | null>}
 */
function get(backupUuid) {
    return new Promise(function (resolve, reject) {
        connection.query({
            sql: "SELECT * FROM backup WHERE uuid=?",
            values: [backupUuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results[0])
            }
        })
    })
}

export {
    create,
    get
}