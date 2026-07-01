import type { PaymentMethodRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PaymentMethodRaw[] | null> {
    const result = await connection.query<PaymentMethodRaw>(
        "SELECT * FROM payment_method"
    );
    return result.rows.length > 0 ? result.rows : null;
}
