import type { PaymentMethodRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PaymentMethodRaw[] | null> {
    const [rows] = await connection.query<PaymentMethodRaw[]>(
        "SELECT * FROM payment_method"
    );
    return rows.length > 0 ? rows : null;
}
