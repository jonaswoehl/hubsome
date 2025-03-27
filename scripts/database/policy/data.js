import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Policy} policyData
 * @returns {Promise<void>}
 */
async function create(policyData) {
    const {
        uuid = createUuid(),
        code,
        name,
        active = false,
        created_by
    } = policyData;
    for (const key of ["name", "created_by"]) {
        if (policyData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO policy (uuid, code, name, active, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, code, name, active, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} policyUuid
 * @returns {Promise<import("@hubsome/types").Policy | null>}
 */
async function get(policyUuid) {
    const [rows] = await connection.query("SELECT * FROM policy WHERE uuid=?", [
        policyUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} policyUuid
 * @returns {Promise<void>}
 */
async function remove(policyUuid) {
    await connection.query("DELETE FROM policy WHERE uuid=?", [policyUuid]);
}

/**
 *
 * @param {import("@hubsome/types").Policy} policyData
 * @returns {Promise<void>}
 */
async function update(policyData) {
    const { uuid, code, name, active = false, updated_by } = policyData;
    for (const key of ["uuid", "code", "name", "updated_by"]) {
        if (policyData[key] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE policy SET code=?, name=?, active=?, updated_by=? WHERE uuid=?",
        [code, name, active, updated_by, uuid]
    );
}

export { create, get, remove, update };
