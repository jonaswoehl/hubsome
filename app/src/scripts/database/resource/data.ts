import type {
    Resource,
    ResourceInsert,
    ResourceRaw,
    ResourceUpdate,
    ResourceUUID
} from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { typeValid } from "@src/scripts/database/component/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(
    resourceUuid: ResourceUUID
): Promise<ResourceRaw | null> {
    const result = await connection.query<ResourceRaw>(
        "SELECT * FROM resource WHERE uuid = $1",
        [resourceUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getByCode(
    resourceCode: Resource["code"]
): Promise<ResourceRaw | null> {
    const result = await connection.query<ResourceRaw>(
        "SELECT * FROM resource WHERE code = $1",
        [resourceCode]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(resourceData: ResourceUpdate, client: Queryable = connection): Promise<void> {
    const {
        uuid,
        code,
        name,
        description,
        template,
        identifier = null,
        backend_component_hidden = false,
        backend_component_type = null,
        // left out: as it is
        revision = null
    } = resourceData;
    const updated_by = getUpdatedBy(resourceData);
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await client.query(
        "UPDATE resource SET code = $1, name = $2, description = $3, template = $4, identifier = $5, backend_component_hidden = $6, backend_component_type = $7, revision = COALESCE($8, revision), updated_by = $9 WHERE uuid = $10",
        [
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
            revision,
            updated_by,
            uuid
        ]
    );
}

export async function create(
    resourceData: ResourceInsert
): Promise<ResourceUUID> {
    const {
        uuid = createUuid(),
        code,
        name,
        description = null,
        template,
        identifier = null,
        backend_component_hidden = false,
        backend_component_type = null,
        revision = false
    } = resourceData;
    const created_by = getCreatedBy(resourceData);
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await connection.query(
        "INSERT INTO resource (uuid, code, name, description, template, identifier, backend_component_hidden, backend_component_type, revision, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)",
        [
            uuid,
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
            revision,
            created_by
        ]
    );
    return uuid;
}

export async function remove(resourceUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM resource WHERE uuid = $1", [resourceUuid]);
}

/** 
 * the id of the field that names the items of a resource changed 
 */
export async function renameIdentifier(resourceCode: Resource["code"], from: string, to: string, client: Queryable = connection): Promise<boolean> {
    const result = await client.query("UPDATE resource SET identifier = $3 WHERE code = $1 AND identifier = $2", [resourceCode, from, to]);
    return (result.rowCount ?? 0) > 0;
}
