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
        created_by
    } = shareData;
    await connection.query(
        "INSERT INTO share (uuid, name, resource, resource_uuid, message, token_uuid, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [uuid, name, resource, resource_uuid, message, token_uuid, created_by]
    );
    return uuid;
}

export async function get(shareUuid: ResourceUUID): Promise<ShareRaw | null> {
    const [rows] = await connection.query<ShareRaw[]>(
        "SELECT * FROM share WHERE uuid=?",
        [shareUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function remove(shareUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM share WHERE uuid=?", [shareUuid]);
}
