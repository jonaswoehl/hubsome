import type { ResourceUUID, Share, ShareInsert, ShareRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function create(shareData: ShareInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        name = null,
        resource,
        resource_uuid,
        message = null,
        token_uuid,
        expires_at = null
    } = shareData;
    const created_by = getCreatedBy(shareData);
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

/**
 * changes the name and the message of a share - what it opens and its token stay as they are
 */
export async function update(
    shareUuid: ResourceUUID,
    shareData: Pick<Share, "name" | "message" | "updated_by">
): Promise<void> {
    await connection.query(
        "UPDATE share SET name = $1, message = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP WHERE uuid = $4",
        [shareData.name, shareData.message, getUpdatedBy(shareData), shareUuid]
    );
}

/**
 * changes until when a share opens - the token carries the same date, as the lookup of the link checks it
 */
export async function updateExpiry(
    shareUuid: ResourceUUID,
    expiresAt: Date | null
): Promise<void> {
    await connection.query(
        "UPDATE share SET expires_at = $1 WHERE uuid = $2",
        [expiresAt, shareUuid]
    );
}

export async function remove(shareUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM share WHERE uuid = $1", [shareUuid]);
}
