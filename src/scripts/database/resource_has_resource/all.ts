import type {
    ExtendableResource,
    ResourceHasResourceRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ResourceHasResourceRaw[] | null> {
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource"
    );
    return rows.length > 0 ? rows : null;
}

export async function getBySourceResource(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID
): Promise<ResourceHasResourceRaw[] | null> {
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
        [sourceResource, sourceResourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

export async function getBySourceResourceAndCode(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID,
    code: string
): Promise<ResourceUUID[] | null>;
export async function getBySourceResourceAndCode(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID,
    code: string,
    fullDataset: boolean
): Promise<ResourceHasResourceRaw[] | null>;
export async function getBySourceResourceAndCode(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID,
    code: string,
    /** if `true`, object representations of the full inserts are returned, else only the target resource uuid; defaults to `false` */
    fullDataset?: boolean
): Promise<ResourceUUID[] | ResourceHasResourceRaw[] | null> {
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
        [sourceResource, sourceResourceUuid, code]
    );
    if (rows.length === 0) {
        return null;
    }
    if (fullDataset) {
        return rows;
    }
    return rows.map(function (item) {
        return item.target_resource_uuid;
    });
}

export async function getByTargetResource(
    targetResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID
): Promise<ResourceHasResourceRaw[] | null> {
    const [rows] = await connection.query<ResourceHasResourceRaw[]>(
        "SELECT * FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
        [targetResource, targetResourceUuid]
    );
    return rows.length > 0 ? rows : null;
}

export type UpdateData = {
    target_resource_uuid: ResourceUUID;
    target_resource: ResourceIdentifier;
    config: Record<string, any> | null;
};

export async function update(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID,
    code: string,
    dataArray: UpdateData[] | null
): Promise<void> {
    await clearBySourceResourceAndUuidAndCode(
        sourceResource,
        sourceResourceUuid,
        code
    );
    if (!dataArray || dataArray.length === 0) {
        return;
    }
    const insertArray = [];
    for (const item of dataArray) {
        const { target_resource_uuid, target_resource, config = null } = item;
        insertArray.push([
            code,
            sourceResourceUuid,
            sourceResource,
            target_resource_uuid,
            target_resource,
            config ? JSON.stringify(config) : null
        ]);
    }
    await connection.query(
        "INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES ?",
        [insertArray]
    );
}

export async function updateExtendableResources<T>(
    sourceResource: ResourceIdentifier,
    sourceResourceData: T extends Record<string, any> ? T : Record<string, any>,
    extendableResources: ExtendableResource[],
    options?: {
        selector?: string;
    }
): Promise<void> {
    for (const { resource, code } of extendableResources) {
        await update(
            sourceResource,
            sourceResourceData.uuid,
            code,
            sourceResourceData[code]?.map(function (item: Record<string, any>) {
                return {
                    target_resource_uuid: options?.selector
                        ? item[options.selector]
                        : item,
                    target_resource: resource
                };
            }) ?? null
        );
    }
}

export async function clearBySourceResourceAndUuidAndCode(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID,
    code: string
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=? AND code=?",
        [sourceResource, sourceResourceUuid, code]
    );
}

export async function clearBySourceResourceAndUuid(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource=? AND source_resource_uuid=?",
        [sourceResource, sourceResourceUuid]
    );
}

export async function clearByTargetResourceAndUuid(
    targetResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE target_resource=? AND target_resource_uuid=?",
        [targetResource, targetResourceUuid]
    );
}

export async function removeResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE (source_resource=? AND source_resource_uuid=?) OR (target_resource=? AND target_resource_uuid=?)",
        [resource, resourceUuid, resource, resourceUuid]
    );
}
