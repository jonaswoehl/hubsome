import type { Article, ResourceUUID } from "@src/types/index.js";

import core from "@src/scripts/core/index.js";
import { StatusError } from "@src/scripts/shared/status.js";
import { getState } from "@src/scripts/shared/stock.js";
import { recordEvent } from "../../event/shared.js";

/**
 * the stock of the articles.
 *
 * an article with `stock_managed` keeps its stock: a sale reduces it, without stock it can not be bought. an article
 * with `sold_out_manual` can never be bought. every other article can be bought without a limit - its stock is
 * only shown. a variant keeps a stock of its own, the one of the row that is sold
 *
 * the hooks are `check`, `reserve` and `release` in this directory, what they share is here:
 *
 * - `check` before an article comes into a cart and before a payment is started
 * - `reserve` when an order is made - in one transaction, all or nothing, the rows locked, so two buyers can not both
 *   get the last one. a payment that arrived before hubsome could check (stripe, the renewal of a subscription) takes
 *   it with `allow_negative` - the stock may become negative, the order is marked as oversold
 * - `release` gives the stock back (a cancelled order, an order that failed after its stock was reserved)
 */

/** an article and how many of it */
export interface StockItem {
    uuid: ResourceUUID;
    amount: number;
}

/** what `reserve` took off an article with a kept stock - handed to `release` to give it back */
export interface StockChange {
    uuid: ResourceUUID;
    amount: number;
}

export interface StockReserveResult {
    change: StockChange[];
    /** the articles that were sold beyond their stock (only with `allow_negative`) */
    oversold: ResourceUUID[];
}

export interface StockOptions {
    /** a payment arrived already - the sale is not refused, the stock may become negative */
    allow_negative?: boolean;
    /** the order the change belongs to, recorded with the event */
    order_uuid?: ResourceUUID | null;
}

type StockReason = "sold_out" | "insufficient_stock" | "not_found";

export { getState };

/**
 * an article can not be bought in the amount asked for - 409, with the article and how many are left, so a
 * frontend can tell the buyer (e.g. "only 2 left")
 */
export class StockError extends StatusError {
    constructor(reason: StockReason, article: { uuid: ResourceUUID; name?: string | null }, available: number | null) {
        const name = article.name ?? article.uuid;
        const message = reason === "not_found"
            ? `article ${name} not found`
            : reason === "sold_out"
                ? `article ${name} is sold out`
                : `article ${name} is only available ${available} times`;
        super(409, reason, message, { article_uuid: article.uuid, stock_available: available });
    }
}

/** the items with the amounts of the same article added up - an article may come several times (comments, prices) */
export function sum(items: StockItem[]): StockItem[] {
    const amount = new Map<ResourceUUID, number>();
    for (const item of items) {
        const value = Number(item.amount ?? 1);
        if (!Number.isFinite(value) || value <= 0) {
            continue;
        }
        amount.set(item.uuid, (amount.get(item.uuid) ?? 0) + value);
    }
    return [...amount].map(([uuid, value]) => ({ uuid, amount: value }));
}

/** the items of a cart or an order - an article with its `amount` (cart) or the amount of its snapshot (order) */
export function fromArticle(article: { uuid: ResourceUUID; amount?: number; snapshot?: { amount?: number } | null }[] | null | undefined): StockItem[] {
    return sum((article ?? []).map(item => ({
        uuid: item.uuid,
        amount: Number(item.amount ?? item.snapshot?.amount ?? 1)
    })));
}

export function getArticle(uuid: ResourceUUID): Article | null {
    try {
        return core.cache.core.getResourceByKey<Article>("article", "uuid", uuid) ?? null;
    } catch (error) {
        return null;
    }
}

export type StockRow = { uuid: ResourceUUID; name: unknown; stock: number | string | null; stock_managed: boolean; sold_out_manual: boolean };

/**
 * the cache and the events after a change of the stock: `article.stock` for every article, `article.sold_out` for
 * one that just ran out
 */
export async function afterChange(
    change: { uuid: ResourceUUID; amount: number }[],
    before: Map<ResourceUUID, number>,
    options: Pick<StockOptions, "order_uuid">
): Promise<void> {
    if (change.length === 0) {
        return;
    }
    for (const { uuid, amount } of change) {
        const stockBefore = before.get(uuid) ?? 0;
        const stock = stockBefore + amount;
        try {
            await core.cache.core.updateResource("article", uuid);
        } catch (error) {
            console.error(`unable to update the cache of article ${uuid} after a change of its stock`, error);
        }
        await recordEvent({
            resource: "article",
            resource_uuid: uuid,
            event: "stock",
            data: { amount, stock, order_uuid: options.order_uuid ?? null }
        });
        if (stockBefore >= 1 && stock < 1) {
            await recordEvent({
                resource: "article",
                resource_uuid: uuid,
                event: "sold_out",
                data: { stock, order_uuid: options.order_uuid ?? null }
            });
        }
    }
    await core.cache.session.rebuild();
}
