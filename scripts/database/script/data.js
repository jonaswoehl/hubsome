import connection from "../setup/connection.js";

import { create as createUuid } from "../../shared/uuid.js";
const shared = {
    uuid: {
        create: createUuid
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} scriptUuid
 * @returns {Promise<import("@hubsome/types").Script | null>}
 */
async function get(scriptUuid) {
    const [rows] = await connection.query("SELECT * FROM script WHERE uuid=?", [
        scriptUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Script} scriptData
 * @returns {Promise<void>}
 */
async function create(scriptData) {
    const {
        uuid = shared.uuid.create(),
        name,
        code,
        description = null,
        source = null,
        defer = false,
        async = false,
        js = null,
        active = false,
        created_by
    } = scriptData;
    await connection.query(
        "INSERT INTO script (uuid, name, code, description, source, defer, async, js, active, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            name,
            code,
            description,
            source,
            defer,
            async,
            js,
            active,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Script} scriptData
 * @returns {Promise<void>}
 */
async function update(scriptData) {
    const {
        uuid,
        name,
        code,
        description = null,
        source = null,
        defer = false,
        async = false,
        js = null,
        active = false,
        updated_by
    } = scriptData;
    await connection.query(
        "UPDATE script SET name=?, code=?, description=?, source=?, defer=?, async=?, js=?, active=?, updated_by=? WHERE uuid=?",
        [
            name,
            code,
            description,
            source,
            defer,
            async,
            js,
            active,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} scriptUuid
 * @returns {Promise<void>}
 */
async function remove(scriptUuid) {
    await connection.query("DELETE FROM script WHERE uuid=?", [scriptUuid]);
}

export { get, create, update, remove };
