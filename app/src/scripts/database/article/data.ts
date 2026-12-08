import type {
    ArticleInsert,
    ArticleRaw,
    ArticleUpdate,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import setup from "@src/scripts/database/article/setup.js";
import { toEditorColumnValue } from "@src/scripts/editor/editor.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    articleData: ArticleInsert,
    client: Queryable = connection
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        reference_number = null,
        name,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        version = false,
        published = false,
        description = null,
        price_sales = null,
        price_cost = null,
        stock = null,
        stock_managed = true,
        sold_out_manual = false,
        vendor_uuid = null,
        currency_uuid = null,
        unit_uuid = null,
        tax_rate_uuid = null,
    } = articleData;
    const created_by = getCreatedBy(articleData);
    if (!created_by) {
        throw "missing created_by";
    }
    await client.query(
        "INSERT INTO article (uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, sitemap_exclude, version, published, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by, stock_managed, sold_out_manual) VALUES($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)",
        [
            uuid,
            reference_number,
            name,
            price_sales,
            price_cost,
            stock,
            slug,
            page_uuid,
            sitemap_exclude,
            version,
            published,
            toEditorColumnValue(setup.column, "description", description),
            vendor_uuid,
            currency_uuid,
            unit_uuid,
            tax_rate_uuid,
            created_by,
            stock_managed,
            sold_out_manual
        ]
    );
    return uuid;
}

export async function get(uuid: ResourceUUID): Promise<ArticleRaw | null> {
    const result = await connection.query<ArticleRaw>(
        "SELECT * FROM article WHERE uuid = $1",
        [uuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM article WHERE uuid = $1", [uuid]);
}

export async function getByReferenceNumber(
    referenceNumber: string | number
): Promise<ArticleRaw | null> {
    const result = await connection.query<ArticleRaw>(
        "SELECT * FROM article WHERE reference_number = $1",
        [referenceNumber]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(articleData: ArticleUpdate): Promise<void> {
    const {
        uuid,
        reference_number = null,
        name = null,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        version = false,
        published = false,
        description = null,
        price_cost = null,
        price_sales = null,
        stock = null,
        currency_uuid = null,
        unit_uuid = null,
        tax_rate_uuid = null,
        vendor_uuid = null,
        stock_managed = null,
        sold_out_manual = null,
    } = articleData;
    const updated_by = getUpdatedBy(articleData);
    if (!uuid) {
        throw "missing uuid";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await connection.query(
        "UPDATE article SET reference_number = $1, name = $2, slug = $3, page_uuid = $4, sitemap_exclude = $5, description = $6, price_cost = $7, price_sales = $8, stock = $9, currency_uuid = $10, unit_uuid = $11, tax_rate_uuid = $12, version = $13, published = $14, vendor_uuid = $15, updated_by = $16, stock_managed = COALESCE($18, stock_managed), sold_out_manual = COALESCE($19, sold_out_manual) WHERE uuid = $17",
        [
            reference_number,
            name,
            slug,
            page_uuid,
            sitemap_exclude,
            toEditorColumnValue(setup.column, "description", description),
            price_cost,
            price_sales,
            stock,
            currency_uuid,
            unit_uuid,
            tax_rate_uuid,
            version,
            published,
            vendor_uuid,
            updated_by,
            uuid,
            stock_managed,
            sold_out_manual
        ]
    );
}

export async function updateProperty(
    uuid: ResourceUUID,
    property: string,
    value: any
): Promise<void> {
    await connection.query(format("UPDATE article SET %I = $1 WHERE uuid = $2", property), [
        value,
        uuid
    ]);
}
