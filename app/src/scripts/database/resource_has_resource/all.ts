import type {
    ExtendableResource,
    ResourceHasResourceRaw,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import format from "pg-format";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<ResourceHasResourceRaw[] | null> {
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource"
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getBySourceResource(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID
): Promise<ResourceHasResourceRaw[] | null> {
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2 ORDER BY id ASC",
        [sourceResource, sourceResourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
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
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2 AND code = $3 ORDER BY id ASC",
        [sourceResource, sourceResourceUuid, code]
    );
    if (result.rows.length === 0) {
        return null;
    }
    if (fullDataset) {
        return result.rows;
    }
    return result.rows.map(function (item) {
        return item.target_resource_uuid;
    });
}

export async function getByTargetResource(
    targetResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID
): Promise<ResourceHasResourceRaw[] | null> {
    const result = await connection.query<ResourceHasResourceRaw>(
        "SELECT * FROM resource_has_resource WHERE target_resource = $1 AND target_resource_uuid = $2",
        [targetResource, targetResourceUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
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
        format("INSERT INTO resource_has_resource (code, source_resource_uuid, source_resource, target_resource_uuid, target_resource, config) VALUES %L", insertArray)
    );
}

export async function updateExtendableResources<T>(
    sourceResource: ResourceIdentifier,
    sourceResourceData: T extends Record<string, any> ? T : Record<string, any>,
    extendableResources: ExtendableResource[],
    options?: {
        selector?: string;
        /** what is stored with the link to an item, by its uuid */
        getConfig?: (targetResourceUuid: ResourceUUID) => Record<string, any> | null;
    }
): Promise<void> {
    for (const { resource, code } of extendableResources) {
        await update(
            sourceResource,
            sourceResourceData.uuid,
            code,
            sourceResourceData[code]?.map(function (item: Record<string, any> | string) {
                // a uuid as it is, also where the hook expects items (`selector`) - e.g. carried over by `shared/patch`
                const targetUuid = options?.selector && typeof item !== "string"
                    ? item[options.selector]
                    : item;
                return {
                    target_resource_uuid: targetUuid,
                    target_resource: resource,
                    config: options?.getConfig?.(targetUuid) ?? null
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
        "DELETE FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2 AND code = $3",
        [sourceResource, sourceResourceUuid, code]
    );
}

/** 
 * the links of one field (`code`) of a resource that point at one item - e.g. when that item is deleted 
 */
export async function clearBySourceResourceAndCodeAndTarget(
    sourceResource: ResourceIdentifier,
    code: string,
    targetResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource = $1 AND code = $2 AND target_resource = $3 AND target_resource_uuid = $4",
        [sourceResource, code, targetResource, targetResourceUuid]
    );
}

export async function clearBySourceResourceAndUuid(
    sourceResource: ResourceIdentifier,
    sourceResourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE source_resource = $1 AND source_resource_uuid = $2",
        [sourceResource, sourceResourceUuid]
    );
}

export async function clearByTargetResourceAndUuid(
    targetResource: ResourceIdentifier,
    targetResourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE target_resource = $1 AND target_resource_uuid = $2",
        [targetResource, targetResourceUuid]
    );
}

export async function removeResource(
    resource: ResourceIdentifier,
    resourceUuid: ResourceUUID
): Promise<void> {
    await connection.query(
        "DELETE FROM resource_has_resource WHERE (source_resource = $1 AND source_resource_uuid = $2) OR (target_resource = $3 AND target_resource_uuid = $4)",
        [resource, resourceUuid, resource, resourceUuid]
    );
}

/**
 * the id of a relation field changed
 */
export async function renameCode(resource: ResourceIdentifier, from: string, to: string, client: Queryable = connection): Promise<void> {
    await client.query("UPDATE resource_has_resource SET code = $3 WHERE source_resource = $1 AND code = $2", [resource, from, to]);
}
