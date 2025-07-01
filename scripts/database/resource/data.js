import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";
import { typeValid } from "../component/shared.js";

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<import("@hubsome/types").Resource | null>}
 */
async function get(resourceUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM resource WHERE uuid=?",
        [resourceUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 * 
 * @param {import("@hubsome/types").Resource["code"]} resourceCode 
 * @returns {Promise<import("@hubsome/types").Resource>}
 */
async function getByCode(resourceCode) {
    const [rows] = await connection.query(
        "SELECT * FROM resource WHERE code=?",
        [resourceCode]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").Resource} resourceData
 * @returns {Promise<void>}
 */
async function update(resourceData) {
    const {
        uuid,
        code,
        name,
        description,
        template,
        identifier = null,
        backend_component_hidden = false,
        backend_component_type = null,
        updated_by
    } = resourceData;
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await connection.query(
        "UPDATE resource SET code=?, name=?, description=?, template=?, identifier=?, backend_component_hidden=?, backend_component_type=?, updated_by=? WHERE uuid=?",
        [
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
            updated_by,
            uuid
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").Resource} resourceData
 * @returns {Promise<void>}
 */
async function create(resourceData) {
    const {
        uuid = createUuid(),
        code,
        name,
        description,
        template,
        identifier = null,
        backend_component_hidden = false,
        backend_component_type = null,
        created_by
    } = resourceData;
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await connection.query(
        "INSERT INTO resource (uuid, code, name, description, template, identifier, backend_component_hidden, backend_component_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
            created_by
        ]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} resourceUuid
 * @returns {Promise<void>}
 */
async function remove(resourceUuid) {
    await connection.query("DELETE FROM resource WHERE uuid=?", [resourceUuid]);
}

export { create, get, getByCode, update, remove };
