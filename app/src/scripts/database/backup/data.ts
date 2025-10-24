import type { BackupInsert, BackupRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";

export async function create(backupData: BackupInsert): Promise<ResourceUUID> {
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
    return uuid;
}

export async function get(backupUuid: ResourceUUID): Promise<BackupRaw | null> {
    const [rows] = await connection.query<BackupRaw[]>(
        "SELECT * FROM backup WHERE uuid=?",
        [backupUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}
