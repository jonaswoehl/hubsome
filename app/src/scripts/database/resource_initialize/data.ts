import type { ResourceInitialize, ResourceInitializeRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

function parse(row: ResourceInitializeRaw): ResourceInitialize {
    const object = (value: unknown) =>
        (typeof value === "string" ? JSON.parse(value) : value ?? {}) as Record<string, unknown>;
    return {
        resource: row.resource,
        resource_uuid: row.resource_uuid,
        source: row.source,
        delivered: object(row.delivered),
        base: object(row.base),
        seen: object(row.seen)
    };
}

export async function getAll(): Promise<ResourceInitialize[]> {
    const result = await connection.query<ResourceInitializeRaw>("SELECT * FROM resource_initialize");
    return result.rows.map(parse);
}

/** 
 * creates the row of an item or replaces it 
 */
export async function save(item: ResourceInitialize): Promise<void> {
    const { resource, resource_uuid, source, delivered, base, seen } = item;
    await connection.query(
        "INSERT INTO resource_initialize (resource, resource_uuid, source, delivered, base, seen) VALUES ($1, $2, $3, $4, $5, $6) " +
            "ON CONFLICT (resource, resource_uuid) DO UPDATE SET source = EXCLUDED.source, delivered = EXCLUDED.delivered, " +
            "base = EXCLUDED.base, seen = EXCLUDED.seen, updated_at = CURRENT_TIMESTAMP",
        [resource, resource_uuid, source, JSON.stringify(delivered), JSON.stringify(base), JSON.stringify(seen)]
    );
}

export async function remove(resource: string, resourceUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM resource_initialize WHERE resource = $1 AND resource_uuid = $2", [
        resource,
        resourceUuid
    ]);
}
