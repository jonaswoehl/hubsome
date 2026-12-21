import type {
    Order,
    OrderInsert,
    OrderRaw,
    OrderUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { takeReferenceNumber } from "@src/scripts/database/setting/core/order.js";
import shared from "@src/scripts/shared/index.js";

export async function get(orderUuid: ResourceUUID): Promise<OrderRaw | null> {
    const result = await connection.query<OrderRaw>(
        'SELECT * FROM "order" WHERE uuid = $1',
        [orderUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function create(orderData: OrderInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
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
        source = "core",
        email = null,
        invoice_name = null,
        shipment_name = null,
        locale = null,
        payment_method_uuid = null,
        voucher_code = null
    } = orderData;
    // the next number of the sequence of the instance, unless the caller brings one of its own
    const reference_number = orderData.reference_number || await takeReferenceNumber();
    // if (!sourceValid?.includes(source)) {
    //     throw "source is not valid"
    // }
    await connection.query(
        'INSERT INTO "order" (uuid, reference_number, resource_uuid, resource, shipment_street, shipment_street_number, shipment_city, shipment_postal_code, shipment_country_uuid, invoice_street, invoice_street_number, invoice_city, invoice_postal_code, invoice_country_uuid, status, source, created_by, email, locale, payment_method_uuid, voucher_code, invoice_name, shipment_name) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)',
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
            resource_uuid,
            email,
            locale,
            payment_method_uuid,
            voucher_code,
            invoice_name,
            shipment_name
        ]
    );
    return uuid;
}

export async function update(orderData: OrderUpdate): Promise<void> {
    const {
        uuid,
        reference_number = null,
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
        'UPDATE "order" SET reference_number = COALESCE($1, reference_number), resource_uuid = $2, resource = $3, shipment_street = $4, shipment_street_number = $5, shipment_city = $6, shipment_postal_code = $7, shipment_country_uuid = $8, invoice_street = $9, invoice_street_number = $10, invoice_city = $11, invoice_postal_code = $12, invoice_country_uuid = $13, status = $14, created_by = $15 WHERE uuid = $16',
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

/** 
 * the marks of the stock of an order - left out, a mark keeps its value 
 */
export async function updateStock(
    orderUuid: ResourceUUID,
    stock: { stock_oversold?: boolean; stock_released?: boolean; stock_change?: { uuid: ResourceUUID; amount: number }[] }
): Promise<void> {
    await connection.query(
        'UPDATE "order" SET stock_oversold = COALESCE($1, stock_oversold), stock_released = COALESCE($2, stock_released), stock_change = COALESCE($3::jsonb, stock_change) WHERE uuid = $4',
        [stock.stock_oversold ?? null, stock.stock_released ?? null, stock.stock_change ? JSON.stringify(stock.stock_change) : null, orderUuid]
    );
}

/** 
 * the status of an order alone 
 */
export async function updateStatus(
    orderUuid: ResourceUUID,
    status: Order["status"],
    updatedBy: string | null
): Promise<void> {
    await connection.query(
        'UPDATE "order" SET status = $1, updated_by = $2 WHERE uuid = $3',
        [status, updatedBy, orderUuid]
    );
}
