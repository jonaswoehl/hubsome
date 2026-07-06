import type { BusinessRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<BusinessRaw[] | null> {
    const result = await connection.query<BusinessRaw>(
        "SELECT * FROM business ORDER BY name ASC"
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getActive(): Promise<BusinessRaw[] | null> {
    const result = await connection.query<BusinessRaw>(
        "SELECT * FROM business WHERE active = $1",
        [true]
    );
    return result.rows.length > 0 ? result.rows : null;
}

export async function getByMembership(
    membershipUuid: ResourceUUID
): Promise<BusinessRaw[] | null> {
    const result = await connection.query<BusinessRaw>(
        "SELECT * FROM business WHERE membership_uuid = $1",
        [membershipUuid]
    );
    return result.rows.length > 0 ? result.rows : null;
}
