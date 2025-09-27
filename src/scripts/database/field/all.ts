import type { FieldRaw, ResourceIdentifier } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<FieldRaw[] | null> {
    const [rows] = await connection.query<FieldRaw[]>("SELECT * FROM field");
    const result = rows.map((item) => {
        if (typeof item.source_option === "string") {
            item.source_option = JSON.parse(item.source_option)
        }
        return item
    });
    return result.length > 0 ? result : null;
}

export async function getByResource(
    resource: ResourceIdentifier
): Promise<FieldRaw[] | null> {
    const [rows] = await connection.query<FieldRaw[]>(
        "SELECT * FROM field WHERE resource=?",
        [resource]
    );
    const result = rows.map((item) => {
        if (typeof item.source_option === "string") {
            item.source_option = JSON.parse(item.source_option)
        }
        return item
    });
    return result.length > 0 ? result : null;
}
