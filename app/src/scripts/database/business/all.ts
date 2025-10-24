import type { BusinessRaw, ResourceUUID } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<BusinessRaw[] | null> {
    const [rows] = await connection.query<BusinessRaw[]>(
        "SELECT * FROM business ORDER BY name ASC"
    );
    return rows.length > 0 ? rows : null;
}

export async function getActive(): Promise<BusinessRaw[] | null> {
    const [rows] = await connection.query<BusinessRaw[]>(
        "SELECT * FROM business WHERE active=?",
        [true]
    );
    return rows.length > 0 ? rows : null;
}

export async function getByMembership(
    membershipUuid: ResourceUUID
): Promise<BusinessRaw[] | null> {
    const [rows] = await connection.query<BusinessRaw[]>(
        "SELECT * FROM business WHERE membership_uuid=?",
        [membershipUuid]
    );
    return rows.length > 0 ? rows : null;
}
