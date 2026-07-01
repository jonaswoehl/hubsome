import type { ResourceUUID, User, UserRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<UserRaw[] | null> {
    const result = await connection.query<UserRaw>('SELECT * FROM "user"');
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByRole(
    roleUuid: ResourceUUID
): Promise<UserRaw[] | null> {
    const result = await connection.query<UserRaw>(
        'SELECT * FROM "user" WHERE role_uuid = $1',
        [roleUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
