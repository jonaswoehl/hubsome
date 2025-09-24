import type {
    BusinessInsert,
    BusinessRaw,
    BusinessUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(
    businessData: BusinessInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name,
        alias = null,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        street = null,
        street_number = null,
        postal_code = null,
        city = null,
        country_uuid = null,
        reference_number = null,
        active = false,
        email_update = false,
        created_by
    } = businessData;
    if (!name) {
        throw "missing name";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        "INSERT INTO business (uuid, name, alias, slug, page_uuid, sitemap_exclude, street, street_number, postal_code, city, country_uuid, reference_number, active, email_update, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            name,
            alias,
            slug,
            page_uuid,
            sitemap_exclude,
            street,
            street_number,
            postal_code,
            city,
            country_uuid,
            reference_number,
            active,
            email_update,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    businessUuid: ResourceUUID
): Promise<BusinessRaw | null> {
    const [rows] = await connection.query<BusinessRaw[]>(
        "SELECT * FROM business WHERE uuid=?",
        [businessUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByReferenceNumber(
    referenceNumber: string | number
): Promise<BusinessRaw | null> {
    const [rows] = await connection.query<BusinessRaw[]>(
        "SELECT * FROM business WHERE reference_number=?",
        [referenceNumber]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function remove(businessUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM business WHERE uuid=?", [businessUuid]);
}

export async function update(businessData: BusinessUpdate): Promise<void> {
    const {
        uuid,
        name,
        alias = null,
        slug = null,
        page_uuid = null,
        sitemap_exclude = false,
        street = null,
        street_number = null,
        postal_code = null,
        city = null,
        country_uuid = null,
        reference_number = null,
        website = null,
        active = false,
        email_update = false,
        updated_by
    } = businessData;
    if (!uuid) {
        throw "missing uuid";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await connection.query(
        "UPDATE business SET name=?, alias=?, slug=?, page_uuid=?, sitemap_exclude=?, street=?, street_number=?, postal_code=?, city=?, country_uuid=?, reference_number=?, website=?, email_update=?, active=?, updated_by=? WHERE uuid=?",
        [
            name,
            alias,
            slug,
            page_uuid,
            sitemap_exclude,
            street,
            street_number,
            postal_code,
            city,
            country_uuid,
            reference_number,
            website,
            email_update,
            active,
            updated_by,
            uuid
        ]
    );
}
