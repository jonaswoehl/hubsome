import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Collection} collectionData
 * @returns {Promise<void>}
 */
async function create(collectionData) {
    const {
        uuid = createUuid(),
        slug,
        type,
        active = true,
        created_by
    } = collectionData;
    await connection.query(
        "INSERT INTO collection (uuid, slug, type, active, `default`, created_by) VALUES (?, ?, ?, ?, ?, ?)",
        [
            uuid,
            slug,
            type,
            active,
            false,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} collectionUuid
 * @returns {Promise<import("@hubsome/types").Collection | null>}
 */
async function get(collectionUuid) {
    const [rows] = await connection.query("SELECT * FROM collection WHERE uuid=?", [
        collectionUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @returns {Promise<import("@hubsome/types").Collection | null>}
 */
async function getBySlug(slug) {
    const [rows] = await connection.query("SELECT * FROM collection WHERE slug=?", [
        slug
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Collection} collectionData
 * @param {import("@hubsome/types").ResourceIdentifier} [resourceCode]
 * @returns {Promise<void>}
 */
async function update(collectionData, resourceCode) {
    const {
        uuid,
        slug,
        type,
        active = true,
        updated_by
    } = collectionData;
    await connection.query(
        "UPDATE collection SET slug=?, type=?, active=?, updated_by=? WHERE uuid=?",
        [
            slug,
            type,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} collectionUuid
 * @returns {Promise<void>}
 */
async function remove(collectionUuid) {
    await connection.query("DELETE FROM collection WHERE uuid=?", [
        collectionUuid
    ]);
}

export {
    create,
    get,
    getBySlug,
    remove,
    update
};
