import type {
    ResourceUUID,
    Role,
    RoleInsert,
    RoleRaw,
    RoleUpdate,
    User,
    UserRaw
} from "@types";

import connection from "@src/scripts/database/setup/connection.js";
import shared from "@src/scripts/shared/index.js";

export async function create(roleData: RoleInsert): Promise<ResourceUUID> {
    const { uuid = shared.uuid.create(), code, name, created_by } = roleData;
    for (const key in roleData) {
        if (roleData[key as keyof RoleInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO role (uuid, code, name, created_by) VALUES ($1, $2, $3, $4)",
        [uuid, code, name, created_by]
    );
    return uuid;
}

export async function get(roleUuid: ResourceUUID): Promise<RoleRaw | null> {
    const result = await connection.query<RoleRaw>(
        "SELECT * FROM role WHERE uuid = $1",
        [roleUuid]
    );
    return result.rows.length > 0 ? (result.rows.at(0) ?? null) : null;
}

export async function getUser(
    roleUuid: ResourceUUID
): Promise<UserRaw[] | null> {
    const result = await connection.query<UserRaw>(
        'SELECT * FROM "user" WHERE role_uuid = $1',
        [roleUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getUserCount(
    roleUuid: ResourceUUID
): Promise<number | null> {
    const result = await connection.query(
        'SELECT COUNT(*) FROM "user" WHERE role_uuid = $1',
        [roleUuid]
    );
    return result.rows.length > 0 ? result.rows.at(0)?.["COUNT(*)"] : null;
}

export async function update(roleData: RoleUpdate): Promise<void> {
    const { uuid, code, name, updated_by } = roleData;
    for (const key in roleData) {
        if (roleData[key as keyof RoleUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE role SET code = $1, name = $2, updated_by = $3 WHERE uuid = $4",
        [code, name, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM role WHERE uuid = $1", [uuid]);
}
