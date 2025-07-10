import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";
import { getResourceValid } from "./shared.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid
 * @returns {Promise<import("@hubsome/types").Field | null>}
 */
async function get(fieldUuid) {
    const [rows] = await connection.query("SELECT * FROM field WHERE uuid=?", [
        fieldUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {string} fieldCode
 * @param {import("@hubsome/types").ResourceIdentifier} resource
 * @returns {Promise<import("@hubsome/types").Field>}
 */
async function getByCode(fieldCode, resource) {
    const [rows] = await connection.query("SELECT * FROM field WHERE code=? AND resource=?", [
        fieldCode,
        resource
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Field} fieldData
 * @returns {Promise<void>}
 */
async function create(fieldData) {
    const {
        uuid = shared.uuid.create(),
        resource,
        type,
        source_resource = null,
        source_option = null,
        code,
        name,
        description = null,
        prefix = null,
        suffix = null,
        localize = false,
        created_by
    } = fieldData;
    const resourceValid = getResourceValid();
    if (!resourceValid.includes(resource)) {
        throw `invalid resource ${resource}`;
    }
    await connection.query(
        "INSERT INTO field (uuid, resource, type, source_resource, source_option, code, name, description, prefix, suffix, localize, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            resource,
            type,
            source_resource,
            Array.isArray(source_option) ? JSON.stringify(source_option) : source_option,
            code,
            name,
            description,
            prefix,
            suffix,
            localize,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Field} fieldData
 * @param {boolean} skipResourceValidation
 * @returns {Promise<void>}
 */
async function update(fieldData, skipResourceValidation) {
    const {
        uuid,
        resource,
        type,
        source_resource = null,
        source_option = null,
        code,
        name,
        description = null,
        prefix = null,
        suffix = null,
        localize = false,
        updated_by
    } = fieldData;
    if (!skipResourceValidation) {
        const resourceValid = getResourceValid();
        if (!resourceValid.includes(resource)) {
            throw `invalid resource ${resource}`;
        }
    }
    for (const key in fieldData) {
        if (fieldData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE field SET resource=?, type=?, source_resource=?, source_option=?, code=?, name=?, description=?, prefix=?, suffix=?, localize=?, updated_by=? WHERE uuid=?",
        [
            resource,
            type,
            source_resource,
            source_option ? JSON.stringify(source_option) : null,
            code,
            name,
            description,
            prefix,
            suffix,
            localize,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} fieldUuid
 * @returns {Promise<void>}
 */
async function remove(fieldUuid) {
    await connection.query("DELETE FROM field WHERE uuid=?", [fieldUuid]);
}

export { get, getByCode, create, update, remove };
