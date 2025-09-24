import type { PaymentRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<PaymentRaw[] | null> {
    const [rows] = await connection.query<PaymentRaw[]>(
        "SELECT * FROM payment"
    );
    return rows.length > 0 ? rows : null;
}
