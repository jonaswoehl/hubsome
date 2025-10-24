import type {
    Order,
    OrderInsert,
    OrderRaw,
    OrderUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

const statusValid: { code: Order["status"] }[] = [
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

const sourceValid: Order["source"][] = ["core", "api", "extension"];

export async function get(orderUuid: ResourceUUID): Promise<OrderRaw | null> {
    const [rows] = await connection.query<OrderRaw[]>(
        "SELECT * FROM `order` WHERE uuid=?",
        [orderUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function create(orderData: OrderInsert): Promise<ResourceUUID> {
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

export async function update(orderData: OrderUpdate): Promise<void> {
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
        status = "pending"
    } = orderData;
    await connection.query(
        "UPDATE `order` SET reference_number=?, resource_uuid=?, resource=?, shipment_street=?, shipment_street_number=?, shipment_city=?, shipment_postal_code=?, shipment_country_uuid=?, invoice_street=?, invoice_street_number=?, invoice_city=?, invoice_postal_code=?, invoice_country_uuid=?, status=?, created_by=? WHERE uuid=?",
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
            resource_uuid,
            uuid
        ]
    );
}
