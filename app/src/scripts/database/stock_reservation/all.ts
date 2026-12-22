import type { StockReservationRaw } from "@types";

import connection from "@src/scripts/database/setup/connection.js";

export async function get(): Promise<StockReservationRaw[] | null> {
    const result = await connection.query<StockReservationRaw>("SELECT * FROM stock_reservation ORDER BY id");
    return result.rows.length > 0 ? result.rows : null;
}
