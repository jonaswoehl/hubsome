import type { BackupInsert, BackupRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function create(backupData: BackupInsert): Promise<ResourceUUID> {
    const {
        uuid = createUuid(),
        file_uuid,
        name,
        resource,
    } = backupData;
    const created_by = getCreatedBy(backupData);
    await connection.query(
        "INSERT INTO backup (uuid, file_uuid, name, resource, created_by) VALUES ($1, $2, $3, $4, $5)",
        [uuid, file_uuid, name, resource, created_by]
    );
    return uuid;
}

export async function get(backupUuid: ResourceUUID): Promise<BackupRaw | null> {
    const result = await connection.query<BackupRaw>(
        "SELECT * FROM backup WHERE uuid = $1",
        [backupUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(backupUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM backup WHERE uuid = $1", [backupUuid]);
}
