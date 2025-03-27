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
async function get(orderUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM `order` WHERE uuid=?",
        [orderUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Order} orderData
 * @returns {Promise<import("@hubsome/types").ResourceUUID>}
 */
async function create(orderData) {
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
    await connection.query(
        "INSERT INTO `order` (uuid, reference_number, resource_uuid, resource, shipment_street, shipment_street_number, shipment_city, shipment_postal_code, shipment_country_uuid, invoice_street, invoice_street_number, invoice_city, invoice_postal_code, invoice_country_uuid, status, source, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            reference_number,
            resource_uuid,
            resource,
            shipment_street,
            shipment_street_number,
            shipment_city,
            shipment_postal_code,
            shipment_country_uuid,
            invoice_street,
            invoice_street_number,
            invoice_city,
            invoice_postal_code,
            invoice_country_uuid,
            status,
            source,
            resource_uuid
        ]
    );
    return uuid;
}

/**
 *
 * @param {import("@hubsome/types").Order} orderData
 * @returns {Promise<void>}
 */
async function update(orderData) {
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
    await connection.query(
        "UPDATE `order` SET reference_number=?, resource_uuid=?, resource=?, shipment_street=?, shipment_street_number=?, shipment_city=?, shipment_postal_code=?, shipment_country_uuid=?, invoice_street=?, invoice_street_number=?, invoice_city=?, invoice_postal_code=?, invoice_country_uuid=?, status=?, source=?, created_by=? WHERE uuid=?",
        [
            reference_number,
            resource_uuid,
            resource,
            shipment_street,
            shipment_street_number,
            shipment_city,
            shipment_postal_code,
            shipment_country_uuid,
            invoice_street,
            invoice_street_number,
            invoice_city,
            invoice_postal_code,
            invoice_country_uuid,
            status,
            source,
            resource_uuid,
            uuid
        ]
    );
}

export { get, create, update };
