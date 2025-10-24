import type {
    GlobalInsert,
    GlobalRaw,
    GlobalUpdate,
    ResourceUUID
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import { create as createUuid } from "@src/scripts/shared/uuid.js";
import { encrypt } from "@src/scripts/shared/password.js";

export async function get(globalUuid: ResourceUUID): Promise<GlobalRaw | null> {
    const [rows] = await connection.query<GlobalRaw[]>(
        "SELECT * FROM global WHERE uuid=?",
        [globalUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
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
        updated_by
    } = globalData;
    await connection.query(
        "UPDATE global SET code=?, value=?, name=?, description=?, localize=?, encrypt=?, updated_by=? WHERE uuid=?",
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
        created_by
    } = globalData;
    await connection.query(
        "INSERT INTO global (uuid, code, value, name, description, localize, encrypt, created_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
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
    await connection.query("DELETE FROM global WHERE uuid=?", [globalUuid]);
}
