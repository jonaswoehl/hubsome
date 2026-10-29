import type { VoucherRedemptionRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<VoucherRedemptionRaw[] | null> {
    const result = await connection.query<VoucherRedemptionRaw>("SELECT * FROM voucher_redemption");
    return result.rows.length > 0 ? result.rows : null;
}
