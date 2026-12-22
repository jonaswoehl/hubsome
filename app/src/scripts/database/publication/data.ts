import type { PublicationRaw, ResourceIdentifier, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function get(uuid: ResourceUUID): Promise<PublicationRaw | null> {
    const result = await connection.query<PublicationRaw>("SELECT * FROM publication WHERE uuid = $1", [uuid]);
    return result.rows.at(0) ?? null;
}

export async function getByResource(resource: ResourceIdentifier, resourceUuid: ResourceUUID): Promise<PublicationRaw | null> {
    const result = await connection.query<PublicationRaw>(
        "SELECT * FROM publication WHERE resource = $1 AND resource_uuid = $2 ORDER BY id DESC LIMIT 1",
        [resource, resourceUuid]
    );
    return result.rows.at(0) ?? null;
}

/** 
 * replaces the times of an item - both null removes them 
 */
export async function set(data: Pick<PublicationRaw, "resource" | "resource_uuid" | "publish_at" | "unpublish_at"> & { created_by?: string | null }): Promise<void> {
    await removeByResource(data.resource, data.resource_uuid);
    if (!data.publish_at && !data.unpublish_at) {
        return;
    }
    await connection.query(
        "INSERT INTO publication (uuid, resource, resource_uuid, publish_at, unpublish_at, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [shared.uuid.create(), data.resource, data.resource_uuid, data.publish_at, data.unpublish_at, getCreatedBy(data)]
    );
}

/** 
 * clears a time that was carried out - only the one it was, so a time set meanwhile stays 
 */
export async function clear(uuid: ResourceUUID, column: "publish_at" | "unpublish_at", value: Date): Promise<void> {
    await connection.query(`UPDATE publication SET ${column} = NULL WHERE uuid = $1 AND date_trunc('milliseconds', ${column}) = $2`, [uuid, value]);
    await connection.query("DELETE FROM publication WHERE uuid = $1 AND publish_at IS NULL AND unpublish_at IS NULL", [uuid]);
}

/** 
 * the times of an item - without its uuid those of every item of the resource 
 */
export async function removeByResource(resource: ResourceIdentifier, resourceUuid: ResourceUUID | null = null): Promise<void> {
    await connection.query("DELETE FROM publication WHERE resource = $1 AND ($2::varchar IS NULL OR resource_uuid = $2)", [resource, resourceUuid]);
}

/** the times of an item, like `set` */
export const create = set;
