import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { InvoiceConfigInit, PayPalConfigInit } from "./shared.js";
import { encrypt } from "../../shared/password.js";

/**
 * 
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodData 
 * @returns {Promise<void>}
 */
function create(paymentMethodData) {
    return new Promise(function (resolve, reject) {
        const {
            uuid = shared.uuid.create(),
            type,
            code,
            name = null,
            description = null,
            business_uuid = null,
            active = false,
            created_by
        } = paymentMethodData;
        let {
            config
        } = paymentMethodData;
        switch (type) {
            case "paypal":
                config = new PayPalConfigInit();
                break;
            case "invoice":
                config = new InvoiceConfigInit();
                break;
        }
        if (!created_by) {
            throw "missing created_by"
        }
        connection.query({
            sql: "INSERT INTO payment_method (uuid, type, code, name, description, business_uuid, config, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            values: [uuid, type, code, name, description, business_uuid, JSON.stringify(config), active, created_by]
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
 * @param {import("@hubsome/types").ResourceUUID} paymentMethodUuid 
 * @returns {Promise<import("@hubsome/types").PaymentMethod | null>}
 */
function get(paymentMethodUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM payment_method WHERE uuid=?",
            values: [paymentMethodUuid]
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
 * @param {import("@hubsome/types").PaymentMethod} paymentMethodData 
 * @returns {Promise<void>}
 */
function update(paymentMethodData) {
    return new Promise(function(resolve, reject) {
        const {
            uuid,
            type,
            code,
            name,
            description = null,
            business_uuid = null,
            active = false,
            updated_by
        } = paymentMethodData;
        let {
            config
        } = paymentMethodData;
        if (!config) {
            switch (type) {
                case "paypal":
                    config = new PayPalConfigInit();
                    break;
                case "invoice":
                    config = new InvoiceConfigInit();
                    break;
            }
        }
        switch (type) {
            case "paypal":
                if (config.client_secret) {
                    config.client_secret = encrypt(config.client_secret)
                }
                break;
        }
        connection.query({
            sql: "UPDATE payment_method SET type=?, code=?, name=?, description=?, business_uuid=?, config=?, active=?, updated_by=? WHERE uuid=?",
            values: [type, code, name, description, business_uuid, config ? JSON.stringify(config) : null, active, updated_by, uuid]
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