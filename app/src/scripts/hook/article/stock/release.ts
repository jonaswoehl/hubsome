import type { ResourceUUID } from "@src/types/index.js";

import { transaction } from "@src/scripts/database/setup/connection.js";
import { afterChange, sum, type StockChange, type StockItem, type StockOptions } from "./shared.js";

/** gives the stock back that `reserve` took (an article deleted in between is left out) */
export default async function release(change: StockChange[], options: Pick<StockOptions, "order_uuid"> = {}): Promise<void> {
    const list = sum(change).sort((a, b) => a.uuid.localeCompare(b.uuid));
    if (list.length === 0) {
        return;
    }
    const before = new Map<ResourceUUID, number>();
    const released = await transaction(async function (client) {
        const done: StockItem[] = [];
        for (const { uuid, amount } of list) {
            const { rows } = await client.query<{ stock: number | string | null }>(
                "UPDATE article SET stock = stock + $1 WHERE uuid = $2 AND stock_managed RETURNING stock",
                [amount, uuid]
            );
            const row = rows.at(0);
            if (!row) {
                continue;
            }
            before.set(uuid, Number(row.stock ?? 0) - amount);
            done.push({ uuid, amount });
        }
        return done;
    });
    await afterChange(released, before, options);
}

