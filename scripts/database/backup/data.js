import connection from "../setup/connection.js";
import { create as createUuid } from "../../shared/uuid.js";

/**
 *
 * @param {import("@hubsome/types").Backup} backupData
 * @returns {Promise<void>}
 */
async function create(backupData) {
    const {
        uuid = createUuid(),
        file_uuid,
        name,
        resource,
        created_by
    } = backupData;
    await connection.query(
        "INSERT INTO backup (uuid, file_uuid, name, resource, created_by) VALUES (?, ?, ?, ?, ?)",
        [uuid, file_uuid, name, resource, created_by]
    );
}

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} backupUuid
 * @returns {Promise<import("@hubsome/types").Backup | null>}
 */
async function get(backupUuid) {
    const [rows] = await connection.query("SELECT * FROM backup WHERE uuid=?", [
        backupUuid
    ]);
    return rows.length > 0 ? rows.at(0) : null;
}

export { create, get };
