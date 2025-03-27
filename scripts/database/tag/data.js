import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

/**
 *
 * @param {import("@hubsome/types").Tag} tagData
 * @returns {Promise<void>}
 */
async function create(tagData) {
    const {
        uuid = shared.uuid.create(),
        name,
        slug,
        description = null,
        internal = false,
        active = false,
        created_by
    } = tagData;
    for (const key in tagData) {
        switch (key) {
            case "slug":
                if (tagData.internal === true) {
                    continue;
                }
                break;
            default:
                if (tagData[key] === undefined) {
                    throw `missing ${key}`;
                }
                break;
        }
    }
    await connection.query(
        "INSERT INTO tag (uuid, name, slug, description, internal, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uuid, name, slug, description, internal, active, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tagUuid
 * @returns {Promise<import("@hubsome/types").Tag | null>}
 */
async function get(tagUuid) {
    const [rows] = await connection.query("SELECT * FROM tag WHERE uuid=?", [
        tagUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Slug} slug
 * @returns {Promise<import("@hubsome/types").Tag | null>}
 */
async function getBySlug(slug) {
    const [rows] = await connection.query("SELECT * FROM tag WHERE slug=?", [
        slug
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tagUuid
 * @returns {Promise<number>}
 */
async function getPageCount(tagUuid) {
    const [rows] = await connection.query(
        "SELECT COUNT(*) FROM page_has_resource WHERE resource=? AND resource_uuid=?",
        ["tag", tagUuid]
    );
    return rows.length > 0 ? rows.at(0)["COUNT(*)"] : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} tagUuid
 * @returns {Promise<number>}
 */
async function getPostCount(tagUuid) {
    const [rows] = await connection.query(
        "SELECT COUNT(*) FROM post_has_resource WHERE resource=? AND resource_uuid=?",
        ["tag", tagUuid]
    );
    return rows.length > 0 ? rows.at(0)["COUNT(*)"] : null;
}

/**
 *
 * @param {import("@hubsome/types").Tag} tagData
 * @returns {Promise<void>}
 */
async function update(tagData) {
    const {
        uuid,
        name,
        slug = null,
        description = null,
        internal = false,
        active = false,
        updated_by
    } = tagData;
    await connection.query(
        "UPDATE tag SET name=?, slug=?, description=?, internal=?, active=?, updated_by=? WHERE uuid=?",
        [name, slug, description, internal, active, updated_by, uuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
async function remove(uuid) {
    await connection.query("DELETE FROM tag WHERE uuid=?", [uuid]);
}

export { create, get, getBySlug, getPageCount, getPostCount, remove, update };
