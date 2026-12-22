import type { Article, Cart, CartLine } from "@src/types/index.js";

import hook from "@src/scripts/hook/index.js";
import { releaseCart } from "@src/scripts/hook/cart/reservation.js";
import check from "@src/scripts/hook/article/stock/check.js";

/**
 * sets how many units of an article the cart holds - 0 takes it out. more units are checked against the stock
 * (`StockError` 409, see `cart/add-article`), the other lines keep amount, comment and price
 */
export default async function (
    cartUuid: Cart["uuid"],
    articleUuid: Article["uuid"],
    amount: number
): Promise<void> {
    if (!Number.isInteger(amount) || amount < 0) {
        throw "the amount of an article in a cart is a whole number from 0";
    }
    const cartData = await hook["cart/get"](cartUuid);
    const lines = cartData.article ?? [];
    const inCart = lines
        .filter(line => line.uuid === articleUuid)
        .reduce((sum, line) => sum + Number(line.amount ?? 1), 0);
    if (amount === inCart) {
        return;
    }
    await releaseCart(cartUuid);
    if (amount === 0) {
        await hook["cart/delete-article"](cartUuid, articleUuid);
        return;
    }
    if (amount < inCart) {
        await hook["cart/remove-article"](cartUuid, articleUuid, inCart - amount);
        return;
    }
    check([{ uuid: articleUuid, amount }]);
    // the lines as they are, the units added to the last line of the article - or a line of its own
    const lastIndex = lines.map(line => line.uuid).lastIndexOf(articleUuid);
    const next: CartLine[] = lines.map(function (line, index) {
        const snapshot = (line as { snapshot?: { comment?: string; price_sales?: number } | null }).snapshot;
        return {
            uuid: line.uuid,
            amount: Number(line.amount ?? 1) + (index === lastIndex ? amount - inCart : 0),
            ...(snapshot?.comment ? { comment: snapshot.comment } : {}),
            ...(snapshot?.price_sales ? { price_sales: snapshot.price_sales } : {})
        };
    });
    if (lastIndex === -1) {
        next.push({ uuid: articleUuid, amount });
    }
    // checked above for the article - the other lines do not change
    await hook["cart/set-article"](cartUuid, next, { stock_check: false });
}
