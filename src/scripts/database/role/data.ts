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
import type { RowDataPacket } from "mysql2";

export async function create(roleData: RoleInsert): Promise<ResourceUUID> {
    const { uuid = shared.uuid.create(), code, name, created_by } = roleData;
    for (const key in roleData) {
        if (roleData[key as keyof RoleInsert] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "INSERT INTO role (uuid, code, name, created_by) VALUES (?, ?, ?, ?)",
        [uuid, code, name, created_by]
    );
    return uuid;
}

export async function get(roleUuid: ResourceUUID): Promise<RoleRaw | null> {
    const [rows] = await connection.query<RoleRaw[]>(
        "SELECT * FROM role WHERE uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? (rows.at(0) ?? null) : null;
}

export async function getUser(
    roleUuid: ResourceUUID
): Promise<UserRaw[] | null> {
    const [rows] = await connection.query<UserRaw[]>(
        "SELECT * FROM user WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows : null;
}

export async function getUserCount(
    roleUuid: ResourceUUID
): Promise<number | null> {
    const [rows] = await connection.query<RowDataPacket[]>(
        "SELECT COUNT(*) FROM user WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows.at(0)?.["COUNT(*)"] : null;
}

export async function update(roleData: RoleUpdate): Promise<void> {
    const { uuid, code, name, updated_by } = roleData;
    for (const key in roleData) {
        if (roleData[key as keyof RoleUpdate] === undefined) {
            throw `missing ${key}`;
        }
    }
    await connection.query(
        "UPDATE role SET code=?, name=?, updated_by=? WHERE uuid=?",
        [code, name, updated_by, uuid]
    );
}

export async function remove(uuid: ResourceUUID): Promise<void> {
    await connection.query("DELETE FROM role WHERE uuid=?", [uuid]);
}
