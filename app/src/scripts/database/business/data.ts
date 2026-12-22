import type {
    BusinessInsert,
    BusinessRaw,
    BusinessUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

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
        website = null,
        tax_number = null,
        vat_id = null,
        email = null,
        phone = null,
        bank_holder = null,
        bank_iban = null,
        bank_bic = null,
        active = false,
    } = businessData;
    const created_by = getCreatedBy(businessData);
    if (!name) {
        throw "missing name";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    await connection.query(
        "INSERT INTO business (uuid, name, alias, slug, page_uuid, sitemap_exclude, street, street_number, postal_code, city, country_uuid, reference_number, website, tax_number, vat_id, email, phone, bank_holder, bank_iban, bank_bic, active, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)",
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
            website,
            tax_number,
            vat_id,
            email,
            phone,
            bank_holder,
            bank_iban,
            bank_bic,
            active,
            created_by
        ]
    );
    return uuid;
}

export async function get(
    businessUuid: ResourceUUID
): Promise<BusinessRaw | null> {
    const result = await connection.query<BusinessRaw>(
        "SELECT * FROM business WHERE uuid = $1",
        [businessUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByReferenceNumber(
    referenceNumber: string | number
): Promise<BusinessRaw | null> {
    const result = await connection.query<BusinessRaw>(
        "SELECT * FROM business WHERE reference_number = $1",
        [referenceNumber]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(businessUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM business WHERE uuid = $1", [businessUuid]);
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
        tax_number = null,
        vat_id = null,
        email = null,
        phone = null,
        bank_holder = null,
        bank_iban = null,
        bank_bic = null,
        active = false,
    } = businessData;
    const updated_by = getUpdatedBy(businessData);
    if (!uuid) {
        throw "missing uuid";
    }
    if (!updated_by) {
        throw "missing updated_by";
    }
    await connection.query(
        "UPDATE business SET name = $1, alias = $2, slug = $3, page_uuid = $4, sitemap_exclude = $5, street = $6, street_number = $7, postal_code = $8, city = $9, country_uuid = $10, reference_number = $11, website = $12, tax_number = $13, vat_id = $14, email = $15, phone = $16, bank_holder = $17, bank_iban = $18, bank_bic = $19, active = $20, updated_by = $21 WHERE uuid = $22",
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
            tax_number,
            vat_id,
            email,
            phone,
            bank_holder,
            bank_iban,
            bank_bic,
            active,
            updated_by,
            uuid
        ]
    );
}
