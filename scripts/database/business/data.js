import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Business} businessData
 * @returns {Promise<void>}
 */
async function create(businessData) {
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
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<import("@hubsome/types").Business | null>}
 */
async function get(businessUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM business WHERE uuid=?",
        [businessUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string | number} referenceNumber
 * @returns {Promise<import("@hubsome/types").Business | null>}
 */
async function getByReferenceNumber(referenceNumber) {
    const [rows] = await connection.query(
        "SELECT * FROM business WHERE reference_number=?",
        [referenceNumber]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<import("@hubsome/types").Member | null>}
 */
async function getMember(businessUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM member WHERE business_uuid=?",
        [businessUuid]
    );
    return rows.length > 0 ? rows : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<number>}
 */
async function getMemberCount(businessUuid) {
    const [rows] = await connection.query(
        "SELECT COUNT(*) FROM member WHERE business_uuid=?",
        [businessUuid]
    );
    return rows.at(0)["COUNT(*)"];
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} businessUuid
 * @returns {Promise<void>}
 */
async function remove(businessUuid) {
    await connection.query("DELETE FROM business WHERE uuid=?", [businessUuid]);
}

/**
 *
 * @param {import("@hubsome/types").Business} businessData
 * @returns {Promise<void>}
 */
async function update(businessData) {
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

export {
    create,
    get,
    getByReferenceNumber,
    getMemberCount,
    getMember,
    remove,
    update
};
