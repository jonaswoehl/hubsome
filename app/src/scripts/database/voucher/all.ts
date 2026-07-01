import type { VoucherRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<VoucherRaw[] | null> {
    const result = await connection.query<VoucherRaw>(
        "SELECT * FROM voucher"
    );
    return result.rows.length > 0 ? result.rows : null;
}
