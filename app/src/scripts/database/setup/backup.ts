import type { RowDataPacket } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function getTableAll(): Promise<string[]> {
    const [rows] = await connection.query<RowDataPacket[]>("SHOW TABLES");
    return rows.map(function (item) {
        return Object.values(item).at(0);
    });
}
