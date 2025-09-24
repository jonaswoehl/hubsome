import type {
    ArticleInsert,
    ArticleRaw,
    ArticleUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    articleData: ArticleInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        reference_number = null,
        name,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        version = false,
        active = false,
        description = null,
        price_sales = null,
        price_cost = null,
        stock = null,
        vendor_uuid = null,
        currency_uuid = null,
        unit_uuid = null,
        tax_rate_uuid = null,
        created_by
    } = articleData;
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        "INSERT INTO article (uuid, reference_number, name, price_sales, price_cost, stock, slug, page_uuid, sitemap_exclude, version, active, description, vendor_uuid, currency_uuid, unit_uuid, tax_rate_uuid, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
            active,
            description,
            vendor_uuid,
            currency_uuid,
            unit_uuid,
            tax_rate_uuid,
            created_by
        ]
    );
    return uuid;
}

export async function get(uuid: ResourceUUID): Promise<ArticleRaw | null> {
    const [rows] = await connection.query<ArticleRaw[]>(
        "SELECT * FROM article WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM article WHERE uuid=?", [uuid]);
}

export async function getByReferenceNumber(
    referenceNumber: string | number
): Promise<ArticleRaw | null> {
    const [rows] = await connection.query<ArticleRaw[]>(
        "SELECT * FROM article WHERE reference_number=?",
        [referenceNumber]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        active = false,
        description = null,
        price_cost = null,
        price_sales = null,
        stock = null,
        currency_uuid = null,
        unit_uuid = null,
        tax_rate_uuid = null,
        vendor_uuid = null,
        updated_by
    } = articleData;
    if (!uuid) {
        throw "missing uuid";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await connection.query(
        "UPDATE article SET reference_number=?, name=?, slug=?, page_uuid=?, sitemap_exclude=?, description=?, price_cost=?, price_sales=?, stock=?, currency_uuid=?, unit_uuid=?, tax_rate_uuid=?, version=?, active=?, vendor_uuid=?, updated_by=? WHERE uuid=?",
        [
            reference_number,
            name,
            slug,
            page_uuid,
            sitemap_exclude,
            description,
            price_cost,
            price_sales,
            stock,
            currency_uuid,
            unit_uuid,
            tax_rate_uuid,
            version,
            active,
            vendor_uuid,
            updated_by,
            uuid
        ]
    );
}

export async function updateProperty(
    uuid: ResourceUUID,
    property: string,
    value: any
): Promise<void> {
    await connection.query("UPDATE article SET ??=? WHERE uuid=?", [
        property,
        value,
        uuid
    ]);
}
