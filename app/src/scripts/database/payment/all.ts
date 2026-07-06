import type { PaymentRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PaymentRaw[] | null> {
    const result = await connection.query<PaymentRaw>(
        "SELECT * FROM payment"
    );
    return result.rows.length > 0 ? result.rows : null;
}
