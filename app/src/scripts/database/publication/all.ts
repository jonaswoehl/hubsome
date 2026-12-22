import type { PublicationRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PublicationRaw[] | null> {
    const result = await connection.query<PublicationRaw>("SELECT * FROM publication ORDER BY id");
    return result.rows.length > 0 ? result.rows : null;
}

/** 
 * the items whose time to go online or offline has come 
 */
export async function getDue(): Promise<PublicationRaw[]> {
    const result = await connection.query<PublicationRaw>(
        "SELECT * FROM publication WHERE publish_at <= CURRENT_TIMESTAMP OR unpublish_at <= CURRENT_TIMESTAMP ORDER BY id"
    );
    return result.rows;
}
