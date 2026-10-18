import type {
    GlobalInsert,
    GlobalRaw,
    GlobalUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { encrypt } from "@src/scripts/shared/password.js";
import { getCreatedBy, getUpdatedBy } from "@src/scripts/shared/issuer.js";

export async function get(globalUuid: ResourceUUID): Promise<GlobalRaw | null> {
    const result = await connection.query<GlobalRaw>(
        "SELECT * FROM global WHERE uuid = $1",
        [globalUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function update(globalData: GlobalUpdate): Promise<void> {
    const {
        uuid,
        code,
        value = null,
        name = null,
        description = null,
        localize = false,
        encrypt: encryptValue = false,
    } = globalData;
    const updated_by = getUpdatedBy(globalData);
    await connection.query(
        "UPDATE global SET code = $1, value = $2, name = $3, description = $4, localize = $5, encrypt = $6, updated_by = $7 WHERE uuid = $8",
        [
            code,
            encryptValue && value ? encrypt(value) : value,
            name,
            description,
            localize,
            encryptValue,
            updated_by,
            uuid
        ]
    );
}

export async function create(globalData: GlobalInsert): Promise<ResourceUUID> {
    const {
        uuid = createUuid(),
        code,
        value = null,
        name = null,
        description = null,
        localize = false,
        encrypt: encryptValue = false,
    } = globalData;
    const created_by = getCreatedBy(globalData);
    await connection.query(
        "INSERT INTO global (uuid, code, value, name, description, localize, encrypt, created_by) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        [
            uuid,
            code,
            encryptValue && value ? encrypt(value) : value,
            name,
            description,
            localize,
            encryptValue,
            created_by
        ]
    );
    return uuid;
}

export async function remove(globalUuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM global WHERE uuid = $1", [globalUuid]);
}
