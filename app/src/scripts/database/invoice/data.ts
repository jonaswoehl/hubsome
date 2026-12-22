import type { InvoiceInsert, InvoiceRaw, ResourceUUID } from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import setup from "@src/scripts/database/invoice/setup.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

/** the columns of the table but the document, which is only read when it is asked for - see `getPdf` */
export const columnWithoutPdf = Object.keys(setup.column).filter(item => item !== "pdf").join(", ");

export async function get(invoiceUuid: ResourceUUID): Promise<InvoiceRaw | null> {
    const result = await connection.query<InvoiceRaw>(
        `SELECT ${columnWithoutPdf} FROM invoice WHERE uuid = $1`,
        [invoiceUuid]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * the invoices of an order and their cancellations, in the order they were made 
 */
export async function getByOrder(orderUuid: ResourceUUID, client: Queryable = connection): Promise<InvoiceRaw[]> {
    const result = await client.query<InvoiceRaw>(
        `SELECT ${columnWithoutPdf} FROM invoice WHERE order_uuid = $1 ORDER BY id`,
        [orderUuid]
    );
    return result.rows;
}

/** 
 * the invoices of many orders in one query, by the uuid of the order - see `getByOrder` 
 */
export async function getByOrders(orderUuids: ResourceUUID[]): Promise<Map<ResourceUUID, InvoiceRaw[]>> {
    const byOrder = new Map<ResourceUUID, InvoiceRaw[]>();
    if (orderUuids.length === 0) {
        return byOrder;
    }
    const result = await connection.query<InvoiceRaw>(
        `SELECT ${columnWithoutPdf} FROM invoice WHERE order_uuid = ANY($1::varchar[]) ORDER BY id`,
        [orderUuids]
    );
    for (const row of result.rows) {
        byOrder.set(row.order_uuid, [...(byOrder.get(row.order_uuid) ?? []), row]);
    }
    return byOrder;
}

export async function isNumberTaken(referenceNumber: string, client: Queryable = connection): Promise<boolean> {
    const result = await client.query("SELECT 1 FROM invoice WHERE reference_number = $1", [referenceNumber]);
    return !!result.rowCount;
}

export async function create(invoiceData: InvoiceInsert, client: Queryable = connection): Promise<ResourceUUID> {
    const uuid = invoiceData.uuid ?? shared.uuid.create();
    const { data } = invoiceData;
    await client.query(
        `INSERT INTO invoice (uuid, reference_number, type, order_uuid, invoice_uuid, data, date, due_date, paid, currency,
            total_net, total_gross, buyer_name, buyer_email, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
            uuid,
            invoiceData.reference_number,
            invoiceData.type,
            invoiceData.order_uuid,
            invoiceData.invoice_uuid ?? null,
            JSON.stringify(data),
            // the columns are taken from `data`, so they always say what the invoice says
            data.date,
            data.due_date,
            data.paid,
            data.currency,
            data.total.net,
            data.total.gross,
            data.buyer.name,
            data.buyer.email,
            getCreatedBy(invoiceData)
        ]
    );
    return uuid;
}

export async function getPdf(invoiceUuid: ResourceUUID): Promise<Buffer | null> {
    const result = await connection.query<{ pdf: Buffer | null }>("SELECT pdf FROM invoice WHERE uuid = $1", [invoiceUuid]);
    return result.rows.at(0)?.pdf ?? null;
}

/**
 * keeps the document - the first one stays, a second one rendered at the same time is dropped
 * @returns the document that is kept
 */
export async function setPdf(invoiceUuid: ResourceUUID, pdf: Buffer): Promise<Buffer> {
    await connection.query("UPDATE invoice SET pdf = $1 WHERE uuid = $2 AND pdf IS NULL", [pdf, invoiceUuid]);
    return (await getPdf(invoiceUuid)) ?? pdf;
}
