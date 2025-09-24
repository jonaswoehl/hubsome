import type { FieldRaw, ResourceIdentifier } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<FieldRaw[] | null> {
    const [rows] = await connection.query<FieldRaw[]>("SELECT * FROM field");
    return rows.length > 0 ? rows : null;
}

export async function getByResource(
    resource: ResourceIdentifier
): Promise<FieldRaw[] | null> {
    const [rows] = await connection.query<FieldRaw[]>(
        "SELECT * FROM field WHERE resource=?",
        [resource]
    );
    return rows.length > 0 ? rows : null;
}
