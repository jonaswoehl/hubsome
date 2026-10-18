import type { ComponentInsert, ComponentRaw, ResourceUUID } from "@types";

import shared from "@src/scripts/shared/index.js";

import connection from "@src/scripts/database/setup/connection.js";
import { getCreatedBy } from "@src/scripts/shared/issuer.js";

export async function create(
    componentData: ComponentInsert
): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        code,
        name,
        kind,
        type,
    } = componentData;
    const created_by = getCreatedBy(componentData);
    await connection.query(
        "INSERT INTO component (uuid, code, name, kind, type, created_by) VALUES ($1, $2, $3, $4, $5, $6)",
        [uuid, code, name, kind, type, created_by]
    );
    return uuid;
}

export async function get(
    componentUuid: ResourceUUID
): Promise<ComponentRaw | null> {
    const result = await connection.query<ComponentRaw>(
        "SELECT * FROM component WHERE uuid = $1",
        [componentUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}
