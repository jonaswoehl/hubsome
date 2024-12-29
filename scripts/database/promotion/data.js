import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} promotionUuid 
 * @returns {Promise<import("@hubsome/types").Promotion | null>}
 */
function get(promotionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM promotion WHERE uuid=?",
            values: [promotionUuid]
        }, function(error, results, fields) {
            if (error) {
                return reject()
            }
            if (results.length > 0) {
                resolve(results[0])
            } else {
                resolve(null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Promotion} promotionData 
 * @returns {Promise<void>}
 */
function update(promotionData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            title,
            description = null,
            disclaimer = null,
            start_at = null,
            end_at = null,
            published_at = null,
            active = false,
            updated_by
        } = promotionData;
        for (const key of ["uuid", "title"]) {
            if (promotionData[key] === undefined) {
                throw `missing ${key}`
            }
        }
        connection.query({
            sql: "UPDATE promotion SET title=?, description=?, disclaimer=?, start_at=?, end_at=?, published_at=?, active=?, updated_by=? WHERE uuid=?",
            values: [title, description, disclaimer, start_at, end_at, published_at, active, updated_by, uuid]
        }, function (error) { 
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
 * @param {import("@hubsome/types").Promotion} promotionData 
 * @returns {Promise<void>}
 */
function create(promotionData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid = createUuid(),
            title,
            description = null,
            disclaimer = null,
            start_at = null,
            end_at = null,
            published_at = null,
            active = false,
            created_by
        } = promotionData;
        for (const key of ["title", "created_by"]) {
            if (promotionData[key] === undefined) {
                throw `missing key ${key}`
            }
        }
        connection.query({
            sql: "INSERT INTO promotion (uuid, title, description, disclaimer, start_at, end_at, published_at, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, title, description, disclaimer, start_at, end_at, published_at, active, created_by]
        }, function (error) {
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
 * @param {import("@hubsome/types").ResourceUUID} promotionUuid 
 * @returns {Promise<void>}
 */
function remove (promotionUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "DELETE FROM promotion WHERE uuid=?",
            values: [promotionUuid]
        }, function(error) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    create,
    get,
    update,
    remove
};