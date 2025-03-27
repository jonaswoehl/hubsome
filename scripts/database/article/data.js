import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Article} articleData
 * @returns {Promise<void>}
 */
async function create(articleData) {
    const {
        uuid = shared.uuid.create(),
        reference_number = null,
        name = null,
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
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<import("@hubsome/types").Article | null>}
 */
async function get(uuid) {
    const [rows] = await connection.query(
        "SELECT * FROM article WHERE uuid=?",
        [uuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM article WHERE uuid=?", [uuid]);
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<import("@hubsome/types").Article[] | null>}
 */
async function getActive(uuid) {
    const [rows] = await connection.query(
        "SELECT * FROM article WHERE uuid=? AND active=?",
        [uuid, true]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string | number} referenceNumber
 * @returns {Promise<import("@hubsome/types").Article | null>}
 */
async function getByReferenceNumber(referenceNumber) {
    const [rows] = await connection.query(
        "SELECT * FROM article WHERE reference_number=?",
        [referenceNumber]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Article} articleData
 * @returns {Promise<void>}
 */
async function update(articleData) {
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

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @param {string} property
 * @param {*} value
 * @returns {Promise<void>}
 */
async function updateProperty(uuid, property, value) {
    await connection.query("UPDATE article SET ??=? WHERE uuid=?", [
        property,
        value,
        uuid
    ]);
}

export {
    create,
    get,
    getActive,
    getByReferenceNumber,
    update,
    updateProperty,
    remove
};
