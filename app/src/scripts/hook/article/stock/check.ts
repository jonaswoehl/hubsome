import { getState } from "@src/scripts/shared/stock.js";
import { getArticle, StockError, sum, type StockItem } from "./shared.js";

/**
 * throws a `StockError` if an article of the list can not be bought in its amount - read from the cache, so it
 * reserves nothing: an other buyer may still be faster, `reserve` decides
 */
export default function check(items: StockItem[]): void {
    for (const { uuid, amount } of sum(items)) {
        const article = getArticle(uuid);
        if (!article) {
            throw new StockError("not_found", { uuid }, null);
        }
        const { sold_out: soldOut, stock_available: available } = getState(article);
        if (soldOut) {
            throw new StockError("sold_out", article, available ?? 0);
        }
        if (available !== null && available < amount) {
            throw new StockError("insufficient_stock", article, available);
        }
    }
}

