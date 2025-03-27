import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} promotionUuid
 * @returns {Promise<import("@hubsome/types").Promotion | null>}
 */
async function get(promotionUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM promotion WHERE uuid=?",
        [promotionUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Promotion} promotionData
 * @returns {Promise<void>}
 */
async function update(promotionData) {
    const {
        uuid,
        title,
        description = null,
        disclaimer = null,
        start_at = null,
        end_at = null,
        published_at = null,
        active = false,
        updated_by
    } = promotionData;
    for (const key of ["uuid", "title"]) {
        if (promotionData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE promotion SET title=?, description=?, disclaimer=?, start_at=?, end_at=?, published_at=?, active=?, updated_by=? WHERE uuid=?",
        [
            title,
            description,
            disclaimer,
            start_at,
            end_at,
            published_at,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Promotion} promotionData
 * @returns {Promise<void>}
 */
async function create(promotionData) {
    const {
        uuid = createUuid(),
        title,
        description = null,
        disclaimer = null,
        start_at = null,
        end_at = null,
        published_at = null,
        active = false,
        created_by
    } = promotionData;
    for (const key of ["title", "created_by"]) {
        if (promotionData[key] === undefined) {
            throw `missing key ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO promotion (uuid, title, description, disclaimer, start_at, end_at, published_at, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            title,
            description,
            disclaimer,
            start_at,
            end_at,
            published_at,
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} promotionUuid
 * @returns {Promise<void>}
 */
async function remove(promotionUuid) {
    await connection.query("DELETE FROM promotion WHERE uuid=?", [
        promotionUuid
    ]);
}

export { create, get, update, remove };
