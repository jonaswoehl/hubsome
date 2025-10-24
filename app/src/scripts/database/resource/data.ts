import type {
    Resource,
    ResourceInsert,
    ResourceRaw,
    ResourceUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { typeValid } from "@src/scripts/database/component/shared.js";

export async function get(
    resourceUuid: ResourceUUID
): Promise<ResourceRaw | null> {
    const [rows] = await connection.query<ResourceRaw[]>(
        "SELECT * FROM resource WHERE uuid=?",
        [resourceUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getByCode(
    resourceCode: Resource["code"]
): Promise<ResourceRaw | null> {
    const [rows] = await connection.query<ResourceRaw[]>(
        "SELECT * FROM resource WHERE code=?",
        [resourceCode]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function update(resourceData: ResourceUpdate): Promise<void> {
    const {
        uuid,
        code,
        name,
        description,
        template,
        identifier = null,
        backend_component_hidden = false,
        backend_component_type = null,
        updated_by
    } = resourceData;
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await connection.query(
        "UPDATE resource SET code=?, name=?, description=?, template=?, identifier=?, backend_component_hidden=?, backend_component_type=?, updated_by=? WHERE uuid=?",
        [
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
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
        created_by
    } = resourceData;
    if (backend_component_type && !typeValid.includes(backend_component_type)) {
        throw `invalid backend component type, valid types are ${typeValid.join(", ")}`;
    }
    await connection.query(
        "INSERT INTO resource (uuid, code, name, description, template, identifier, backend_component_hidden, backend_component_type, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            code,
            name,
            description,
            template,
            identifier,
            backend_component_hidden,
            backend_component_type,
            created_by
        ]
    );
    return uuid;
}

export async function remove(resourceUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM resource WHERE uuid=?", [resourceUuid]);
}
