import type { MemberAccessRecord } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<MemberAccessRecord[]> {
    const result = await connection.query<MemberAccessRecord>("SELECT * FROM member_access");
    return result.rows;
}
