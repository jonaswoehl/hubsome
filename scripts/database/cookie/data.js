import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

import { typeValid } from "./shared.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cookieUuid
 * @returns {Promise<import("@hubsome/types").Cookie>}
 */
async function get(cookieUuid) {
    const [rows] = await connection.query("SELECT * FROM cookie WHERE uuid=?", [
        cookieUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Cookie} cookieData
 * @returns {Promise<void>}
 */
async function create(cookieData) {
    const {
        uuid = shared.uuid.create(),
        code,
        type,
        name,
        description = null,
        business_uuid = null,
        necessary = false,
        active = false,
        created_by
    } = cookieData;
    if (
        !typeValid.some(function (item) {
            return item.id === type;
        })
    ) {
        throw `invalid type ${type}`;
    }
    await connection.query(
        "INSERT INTO cookie (uuid, code, type, name, description, business_uuid, necessary, active, created_by) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            code,
            type,
            name,
            description,
            business_uuid,
            necessary,
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Cookie} cookieData
 * @returns {Promise<void>}
 */
async function update(cookieData) {
    const {
        uuid,
        code,
        type,
        name,
        description = null,
        business_uuid = null,
        necessary = false,
        active = false,
        updated_by
    } = cookieData;
    if (
        !typeValid.some(function (item) {
            return item.id === type;
        })
    ) {
        throw `invalid type ${type}`;
    }
    await connection.query(
        "UPDATE cookie SET code=?, type=?, name=?, description=?, business_uuid=?, necessary=?, active=?, updated_by=? WHERE uuid=?",
        [
            code,
            type,
            name,
            description,
            business_uuid,
            necessary,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} cookieUuid
 * @returns {Promise<void>}
 */
async function remove(cookieUuid) {
    await connection.query("DELETE FROM cookie WHERE uuid=?", [cookieUuid]);
}

export { get, create, update, remove };
