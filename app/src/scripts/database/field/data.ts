import type {
    Field,
    FieldInsert,
    FieldRaw,
    FieldUpdate,
    ResourceIdentifier,
    ResourceUUID
} from "@types";

import connection, { type Queryable } from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";
import { getResourceValid } from "@src/scripts/database/field/shared.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(fieldUuid: ResourceUUID): Promise<FieldRaw | null> {
    const result = await connection.query<FieldRaw>(
        "SELECT * FROM field WHERE uuid = $1",
        [fieldUuid]
    );
    const resultFirst = result.rows.at(0) ?? null;
    if (resultFirst && typeof resultFirst.source_option === "string") {
        resultFirst.source_option = JSON.parse(resultFirst.source_option)
    }
    return resultFirst;
}

export async function getByCode(
    fieldCode: Field["code"],
    resource: ResourceIdentifier
): Promise<FieldRaw | null> {
    const result = await connection.query<FieldRaw>(
        "SELECT * FROM field WHERE code = $1 AND resource = $2",
        [fieldCode, resource]
    );
    const resultFirst = result.rows.at(0) ?? null;
    if (resultFirst && typeof resultFirst.source_option === "string") {
        resultFirst.source_option = JSON.parse(resultFirst.source_option)
    }
    return resultFirst;
}

export async function create(fieldData: FieldInsert, client: Queryable = connection): Promise<ResourceUUID> {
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
        required = false,
        position,
    } = fieldData;
    const created_by = getCreatedBy(fieldData);
    const resourceValid = getResourceValid();
    if (!resourceValid.includes(resource)) {
        throw `invalid resource ${resource}`;
    }
    await client.query(
        'INSERT INTO field (uuid, resource, type, source_resource, source_option, code, name, description, prefix, suffix, localize, "unique", required, position, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)',
        [
            uuid,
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
            required,
            position ?? null,
            created_by
        ]
    );
    return uuid;
}

export async function update(
    fieldData: FieldUpdate,
    skipResourceValidation?: boolean,
    client: Queryable = connection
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
        required = false,
        position,
    } = fieldData;
    const updated_by = getUpdatedBy(fieldData);
    if (!skipResourceValidation) {
        const resourceValid = getResourceValid();
        if (!resourceValid.includes(resource)) {
            throw `invalid resource ${resource}`;
        }
    }
    await client.query(
        // a position left out stays as it is - one of null takes it away
        "UPDATE field SET resource = $1, type = $2, source_resource = $3, source_option = $4, code = $5, name = $6, description = $7, prefix = $8, suffix = $9, localize = $10, \"unique\" = $11, required = $12, updated_by = $13, position = CASE WHEN $15 THEN $16::INTEGER ELSE position END WHERE uuid = $14",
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
            required,
            updated_by,
            uuid,
            position !== undefined,
            position ?? null
        ]
    );
}

export async function remove(fieldUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM field WHERE uuid = $1", [fieldUuid]);
}

/** 
 * stores what happens to an item when the one its relation field points at is deleted
 */
export async function setOnDelete(resource: string, code: string, onDelete: string | null): Promise<void> {
    await connection.query("UPDATE field SET on_delete = $1 WHERE resource = $2 AND code = $3", [onDelete, resource, code]);
}
