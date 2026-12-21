import type { Article, Cart, CartLine } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";

/**
 * takes units of an article out of the requested cart - one by default, the counterpart of `cart/add-article`. with
 * no unit left, the article is gone from the cart (`cart/delete-article`)
 */
export default async function (
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"],
    amount: number = 1
): Promise<void> {
    if (!Number.isInteger(amount) || amount < 1) {
        throw "the amount to remove is a whole number from 1";
    }
    const cartData = await hook["cart/get"](cartUuid);
    const lines = cartData.article ?? [];
    const inCart = lines
        .filter(line => line.uuid === articleUuid)
        .reduce((sum, line) => sum + Number(line.amount ?? 1), 0);
    if (inCart === 0) {
        return;
    }
    if (inCart <= amount) {
        await hook["cart/delete-article"](cartUuid, articleUuid);
        return;
    }
    // the lines as they are, with fewer units of the article - from its last line on
    let left = amount;
    const next: CartLine[] = [];
    for (const line of [...lines].reverse()) {
        let units = Number(line.amount ?? 1);
        if (line.uuid === articleUuid && left > 0) {
            const taken = Math.min(units, left);
            units -= taken;
            left -= taken;
        }
        if (units < 1) {
            continue;
        }
        const snapshot = (line as { snapshot?: { comment?: string; price_sales?: number } | null }).snapshot;
        next.unshift({
            uuid: line.uuid,
            amount: units,
            ...(snapshot?.comment ? { comment: snapshot.comment } : {}),
            ...(snapshot?.price_sales ? { price_sales: snapshot.price_sales } : {})
        });
    }
    // fewer units are never short of stock
    await hook["cart/set-article"](cartUuid, next, { stock_check: false });
}
