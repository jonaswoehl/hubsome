import type { FieldRaw, ResourceIdentifier } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<FieldRaw[] | null> {
    const result = await connection.query<FieldRaw>("SELECT * FROM field");
    const resultExtended = result.rows.map((item) => {
        if (typeof item.source_option === "string") {
            item.source_option = JSON.parse(item.source_option)
        }
        return item
    });
    return resultExtended.length > 0 ? resultExtended : null;
}

export async function getByResource(
    resource: ResourceIdentifier
): Promise<FieldRaw[] | null> {
    const result = await connection.query<FieldRaw>(
        "SELECT * FROM field WHERE resource = $1",
        [resource]
    );
    const resultExtended = result.rows.map((item) => {
        if (typeof item.source_option === "string") {
            item.source_option = JSON.parse(item.source_option)
        }
        return item
    });
    return resultExtended.length > 0 ? resultExtended : null;
}
