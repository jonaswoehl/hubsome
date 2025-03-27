import connection from "../setup/connection.js";
import * as shared from "../../shared/index.js";

async function create(
    name,
    descriptionExternal,
    descriptionInternal,
    userUuid
) {
    const uuid = shared.uuid.create();
    await connection.query(
        "INSERT INTO membership (uuid, name, description_external, description_internal, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, name, descriptionExternal, descriptionInternal, userUuid]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} membershipUuid
 * @returns {Promise<import("@hubsome/types").Membership | null>}
 */
async function get(membershipUuid) {
    const [rows] = await connection.query(
        "SELECT * FROM membership WHERE uuid=?",
        [membershipUuid]
    );
    return rows.length > 0 ? rows.at(0) : null;
}

async function update(
    membershipUuid,
    name,
    descriptionExternal,
    descriptionInternal,
    userUuid
) {
    await connection.query(
        "UPDATE membership SET name=?, description_external=?, description_internal=?, updated_by=? WHERE uuid=?",
        [
            name,
            descriptionExternal,
            descriptionInternal,
            userUuid,
            membershipUuid
        ]
    );
}

export { create, get, update };
