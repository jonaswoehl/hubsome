import type {
    Field,
    FieldInsert,
    FieldRaw,
    FieldUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getResourceValid } from "@src/scripts/database/field/shared.js";

export async function get(fieldUuid: ResourceUUID): Promise<FieldRaw | null> {
    const [rows] = await connection.query<FieldRaw[]>(
        "SELECT * FROM field WHERE uuid=?",
        [fieldUuid]
    );
    const result = rows.at(0) ?? null;
    if (result && typeof result.source_option === "string") {
        result.source_option = JSON.parse(result.source_option)
    }
    return result;
}

export async function getByCode(
    fieldCode: Field["code"],
    resource: ResourceIdentifier
): Promise<FieldRaw | null> {
    const [rows] = await connection.query<FieldRaw[]>(
        "SELECT * FROM field WHERE code=? AND resource=?",
        [fieldCode, resource]
    );
    const result = rows.at(0) ?? null;
    if (result && typeof result.source_option === "string") {
        result.source_option = JSON.parse(result.source_option)
    }
    return result;
}

export async function create(fieldData: FieldInsert): Promise<ResourceUUID> {
    const {
        uuid = shared.uuid.create(),
        resource,
        type,
        source_resource = null,
        source_option = null,
        code,
        name,
        description = null,
        prefix = null,
        suffix = null,
        localize = false,
        unique = false,
        created_by
    } = fieldData;
    const resourceValid = getResourceValid();
    if (!resourceValid.includes(resource)) {
        throw `invalid resource ${resource}`;
    }
    await connection.query(
        "INSERT INTO field (uuid, resource, type, source_resource, source_option, code, name, description, prefix, suffix, localize, `unique`, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
            uuid,
            resource,
            type,
            source_resource,
            JSON.stringify(source_option),
            code,
            name,
            description,
            prefix,
            suffix,
            localize,
            unique,
            created_by
        ]
    );
    return uuid;
}

export async function update(
    fieldData: FieldUpdate,
    skipResourceValidation?: boolean
): Promise<void> {
    const {
        uuid,
        resource,
        type,
        source_resource = null,
        source_option = null,
        code,
        name,
        description = null,
        prefix = null,
        suffix = null,
        localize = false,
        unique = false,
        updated_by
    } = fieldData;
    if (!skipResourceValidation) {
        const resourceValid = getResourceValid();
        if (!resourceValid.includes(resource)) {
            throw `invalid resource ${resource}`;
        }
    }
    for (const key in fieldData) {
        if (fieldData[key as keyof FieldUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE field SET resource=?, type=?, source_resource=?, source_option=?, code=?, name=?, description=?, prefix=?, suffix=?, localize=?, `unique`=?, updated_by=? WHERE uuid=?",
        [
            resource,
            type,
            source_resource,
            source_option ? JSON.stringify(source_option) : null,
            code,
            name,
            description,
            prefix,
            suffix,
            localize,
            unique,
            updated_by,
            uuid
        ]
    );
}

export async function remove(fieldUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM field WHERE uuid=?", [fieldUuid]);
}
