import type { ResourceUUID, User, UserRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<UserRaw[] | null> {
    const [rows] = await connection.query<UserRaw[]>("SELECT * FROM `user`");
    return rows.length > 0 ? rows : null;
}

export async function getByRole(
    roleUuid: ResourceUUID
): Promise<UserRaw[] | null> {
    const [rows] = await connection.query<UserRaw[]>(
        "SELECT * FROM `user` WHERE role_uuid=?",
        [roleUuid]
    );
    return rows.length > 0 ? rows : null;
}
