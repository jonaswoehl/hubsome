import type { VoucherRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<VoucherRaw[] | null> {
    const [rows] = await connection.query<VoucherRaw[]>(
        "SELECT * FROM voucher"
    );
    return rows.length > 0 ? rows : null;
}
