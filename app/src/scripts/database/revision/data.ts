import type { ResourceIdentifier, ResourceUUID, RevisionRaw } from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function get(uuid: ResourceUUID): Promise<RevisionRaw | null> {
    const result = await connection.query<RevisionRaw>("SELECT * FROM revision WHERE uuid = $1", [uuid]);
    return result.rows.at(0) ?? null;
}

/** 
 * the versions of an item without their data, the latest first 
 */
export async function list(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<Omit<RevisionRaw, "data">[]> {
    const result = await connection.query<Omit<RevisionRaw, "data"> & RevisionRaw>(
        "SELECT id, uuid, resource, resource_uuid, created_at, created_by, created_by_resource FROM revision WHERE resource = $1 AND resource_uuid = $2 ORDER BY id DESC",
        [resource, resourceUuid]
    );
    return result.rows;
}

/** 
 * the state the latest version of an item holds, null without one 
 */
export async function getLatest(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<RevisionRaw["data"] | null> {
    const result = await connection.query<RevisionRaw>("SELECT data FROM revision WHERE resource = $1 AND resource_uuid = $2 ORDER BY id DESC LIMIT 1", [resource, resourceUuid]);
    return result.rows.at(0)?.data ?? null;
}

export async function create(data: Pick<RevisionRaw, "resource" | "resource_uuid" | "data" | "created_by"> & { created_at?: Date | null }): Promise<ResourceUUID> {
    const uuid = shared.uuid.create();
    await connection.query(
        "INSERT INTO revision (uuid, resource, resource_uuid, data, created_at, created_by) VALUES ($1, $2, $3, $4, COALESCE($5::timestamp, CURRENT_TIMESTAMP), $6)",
        [uuid, data.resource, data.resource_uuid, JSON.stringify(data.data), data.created_at ?? null, data.created_by]
    );
    return uuid;
}

/** 
 * keeps the latest versions of an item 
 */
export async function trim(resource: ResourceIdentifier, resourceUuid: ResourceUUID, keep: number): Promise<void> {
    await connection.query(
        `DELETE FROM revision WHERE resource = $1 AND resource_uuid = $2 AND id NOT IN (
            SELECT id FROM revision WHERE resource = $1 AND resource_uuid = $2 ORDER BY id DESC LIMIT $3
        )`,
        [resource, resourceUuid, keep]
    );
}

/** 
 * the versions of an item - without its uuid those of every item of the resource 
 */
export async function removeByResource(resource: ResourceIdentifier, resourceUuid: ResourceUUID | null = null): Promise<void> {
    await connection.query("DELETE FROM revision WHERE resource = $1 AND ($2::varchar IS NULL OR resource_uuid = $2)", [resource, resourceUuid]);
}

/** 
 * the id of a field changed 
 */
export async function renameProperty(resource: ResourceIdentifier, from: string, to: string, client: Queryable = connection): Promise<void> {
    await client.query("UPDATE revision SET data = (data - $2::text) || jsonb_build_object($3::text, data -> $2::text) WHERE resource = $1 AND jsonb_exists(data, $2::text)", [resource, from, to]);
}
