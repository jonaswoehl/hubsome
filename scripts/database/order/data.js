import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

const statusValid = [
    {
        code: "pending"
    }, 
    {
        code: "cancelled"
    },
    {
        code: "confirmed"
    },
    {
        code: "processing"
    },
    {
        code: "shipped"
    },
    {
        code: "delivered"
    }, 
    {
        code: "closed"
    }
];

const sourceValid = ["core", "api", "extension"];

/**
 * 
 * @param {import("@hubsome/types").ResourceUUID} orderUuid 
 * @returns {Promise<import("@hubsome/types").Order | null>}
 */
function get(orderUuid) {
    return new Promise(function(resolve, reject) {
        connection.query({
            sql: "SELECT * FROM `order` WHERE uuid=?",
            values: [orderUuid]
        }, function(error, results, fields) {
            if (error) {
                reject(error)
            } else {
                if (results.length > 0) {
                    resolve(results[0])
                } else {
                    resolve(null)
                }
            }
        })
    })
}

/**
 * 
 * @param {import("@hubsome/types").Order} orderData 
 * @returns {Promise<void>}
 */
function create(orderData) {
    return new Promise(async function(resolve, reject) {
        try {
            const {
                uuid = shared.uuid.create(),
                reference_number = shared.uuid.create(),
                resource,
                resource_uuid,
                shipment_street = null,
                shipment_street_number = null,
                shipment_city = null,
                shipment_postal_code = null,
                shipment_country_uuid = null,
                invoice_street = null,
                invoice_street_number = null,
                invoice_city = null,
                invoice_postal_code = null,
                invoice_country_uuid = null,
                status = "pending",
                source = "core"
            } = orderData;
            // if (!sourceValid?.includes(source)) {
            //     throw "source is not valid"
            // }
            connection.query({
                sql: "INSERT INTO `order` (uuid, reference_number, resource_uuid, resource, shipment_street, shipment_street_number, shipment_city, shipment_postal_code, shipment_country_uuid, invoice_street, invoice_street_number, invoice_city, invoice_postal_code, invoice_country_uuid, status, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                values: [uuid, reference_number, resource_uuid, resource, shipment_street, shipment_street_number, shipment_city, shipment_postal_code, shipment_country_uuid, invoice_street, invoice_street_number, invoice_city, invoice_postal_code, invoice_country_uuid, status, source, resource_uuid]
            }, function(error, results, fields) {
                if (error) {
                    throw error
                }
                resolve(uuid)
            })
        } catch(error) {
            reject(error)
        }
    })
}

/**
 * 
 * @param {import("@hubsome/types").Order} orderData 
 * @returns {Promise<void>}
 */
function update(orderData) {
    return new Promise(async function(resolve, reject) {
        try {
            const {
                uuid,
                reference_number = shared.uuid.create(),
                resource,
                resource_uuid,
                shipment_street = null,
                shipment_street_number = null,
                shipment_city = null,
                shipment_postal_code = null,
                shipment_country_uuid = null,
                invoice_street = null,
                invoice_street_number = null,
                invoice_city = null,
                invoice_postal_code = null,
                invoice_country_uuid = null,
                status = "pending",
                source = "core"
            } = orderData;
            connection.query({
                sql: "UPDATE `order` SET reference_number=?, resource_uuid=?, resource=?, shipment_street=?, shipment_street_number=?, shipment_city=?, shipment_postal_code=?, shipment_country_uuid=?, invoice_street=?, invoice_street_number=?, invoice_city=?, invoice_postal_code=?, invoice_country_uuid=?, status=?, source=?, created_by=? WHERE uuid=?",
                values: [reference_number, resource_uuid, resource, shipment_street, shipment_street_number, shipment_city, shipment_postal_code, shipment_country_uuid, invoice_street, invoice_street_number, invoice_city, invoice_postal_code, invoice_country_uuid, status, source, resource_uuid, uuid]
            }, function(error, results, fields) {
                if (error) {
                    throw error
                }
                resolve()
            })
        } catch(error) {
            reject(error)
        }
    })
}

export { 
    get, 
    create,
    update
}