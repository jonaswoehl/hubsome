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
        "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES (?, ?, ?, ?, ?, ?)",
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
    await connection.query(
        `DELETE FROM resource_has_resource WHERE source_resource_uuid=? AND source_resource=? AND target_resource_uuid=? AND target_resource=? AND code=?${limit ? ` LIMIT ${limit}` : ""}`,
        [
            sourceResourceUuid,
            sourceResource,
            targetResourceUuid,
            targetResource,
            code,
            limit
        ]
    );
}
