import type { ResourceUUID } from "@src/types/index.js";

import { transaction } from "@src/scripts/database/setup/connection.js";
import {
    afterChange,
    getArticle,
    StockError,
    sum,
    type StockChange,
    type StockItem,
    type StockOptions,
    type StockReserveResult,
    type StockRow
} from "./shared.js";

/**
 * takes the amounts off the articles with a kept stock - in one transaction: the rows are locked (in the order of
 * their uuid, so two orders do not wait for each other), checked and reduced. throws a `StockError` and changes
 * nothing, if one of them can not be bought - unless `allow_negative`
 */
export default async function reserve(items: StockItem[], options: StockOptions = {}): Promise<StockReserveResult> {
    const list = sum(items).sort((a, b) => a.uuid.localeCompare(b.uuid));
    if (list.length === 0) {
        return { change: [], oversold: [] };
    }
    const before = new Map<ResourceUUID, number>();
    const result = await transaction(async function (client) {
        const change: StockChange[] = [];
        const oversold: ResourceUUID[] = [];
        for (const { uuid, amount } of list) {
            const { rows } = await client.query<StockRow>(
                "SELECT uuid, name, stock, stock_managed, sold_out_manual FROM article WHERE uuid = $1 FOR UPDATE",
                [uuid]
            );
            const row = rows.at(0);
            if (!row) {
                if (options.allow_negative) {
                    continue;
                }
                throw new StockError("not_found", { uuid }, null);
            }
            const stock = Number(row.stock ?? 0);
            const article = { uuid, name: getArticle(uuid)?.name ?? (typeof row.name === "string" ? row.name : null) };
            const available = row.stock_managed ? Math.max(0, Math.floor(stock)) : null;
            if (!options.allow_negative) {
                if (row.sold_out_manual || (available !== null && available < 1)) {
                    throw new StockError("sold_out", article, available ?? 0);
                }
                if (available !== null && available < amount) {
                    throw new StockError("insufficient_stock", article, available);
                }
            } else if (row.sold_out_manual || (available !== null && available < amount)) {
                oversold.push(uuid);
            }
            if (!row.stock_managed) {
                continue;
            }
            await client.query("UPDATE article SET stock = stock - $1 WHERE uuid = $2", [amount, uuid]);
            before.set(uuid, stock);
            change.push({ uuid, amount });
        }
        return { change, oversold };
    });
    await afterChange(result.change.map(item => ({ uuid: item.uuid, amount: -item.amount })), before, options);
    return result;
}

