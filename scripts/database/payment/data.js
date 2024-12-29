import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 * 
 * @param {import("@hubsome/types").Payment} paymentData 
 * @returns {Promise<void>}
 */
function create(paymentData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            payment_method_uuid,
            amount,
            config = null,
            created_by
        } = paymentData;
        if (!created_by) {
            throw "missing created_by"
        }
        connection.query({
            sql: "INSERT INTO payment (uuid, payment_method_uuid, amount, config, created_by) VALUES (?, ?, ?, ?, ?)",
            values: [uuid, payment_method_uuid, amount, config ? JSON.stringify(config) : null, created_by]
        }, async function (error, results, fields) {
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
 * @param {import("@hubsome/types").ResourceUUID} paymentUuid 
 * @returns {Promise<import("@hubsome/types").Payment | null>}
 */
function get(paymentUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM payment WHERE uuid=?",
            values: [paymentUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve(results.at(0) ?? null)
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Payment} paymentData 
 * @returns {Promise<void>}
 */
function update(paymentData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            payment_method_uuid,
            amount,
            config = null,
            updated_by
        } = paymentData;
        connection.query({
            sql: "UPDATE payment SET payment_method_uuid=?, amount=?, config=?, updated_by=? WHERE uuid=?",
            values: [payment_method_uuid, amount, config ? JSON.stringify(config) : null, updated_by, uuid]
        }, function (error, results, fields) {
            if (error) {
                reject(error)
            } else {
                resolve()
            }
        })
    })
}

export {
    get,
    create,
    update
}