import type { ResourceUUID, ShareInsert, ShareRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(shareData: ShareInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name = null,
        resource,
        resource_uuid,
        message = null,
        token_uuid,
        created_by,
        expires_at = null
    } = shareData;
    await connection.query(
        "INSERT INTO share (uuid, name, resource, resource_uuid, message, token_uuid, created_by, expires_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        [uuid, name, resource, resource_uuid, message, token_uuid, created_by, expires_at]
    );
    return uuid;
}

export async function get(shareUuid: ResourceUUID): Promise<ShareRaw | null> {
    const result = await connection.query<ShareRaw>(
        "SELECT * FROM share WHERE uuid = $1",
        [shareUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function remove(shareUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM share WHERE uuid = $1", [shareUuid]);
}
