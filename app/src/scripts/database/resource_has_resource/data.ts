import type { ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function add(
    sourceResourceUuid: ResourceUUID,
    sourceResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID,
    targetResource: ResourceIdentifier,
    code: string,
    config?: object | null
): Promise<void> {
    await connection.query(
        "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES ($1, $2, $3, $4, $5, $6)",
        [
            code,
            sourceResourceUuid,
            sourceResource,
            targetResourceUuid,
            targetResource,
            JSON.stringify(config)
        ]
    );
}

export async function remove(
    sourceResourceUuid: ResourceUUID,
    sourceResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID,
    targetResource: ResourceIdentifier,
    code: string,
    limit?: number
): Promise<void> {
    const condition = "source_resource_uuid = $1 AND source_resource = $2 AND target_resource_uuid = $3 AND target_resource = $4 AND code = $5";
    await connection.query(
        limit
            ? `DELETE FROM resource_has_resource WHERE id IN (SELECT id FROM resource_has_resource WHERE ${condition} ORDER BY id LIMIT ${Math.max(1, Math.floor(limit))})`
            : `DELETE FROM resource_has_resource WHERE ${condition}`,
        [
            sourceResourceUuid,
            sourceResource,
            targetResourceUuid,
            targetResource,
            code
        ]
    );
}
