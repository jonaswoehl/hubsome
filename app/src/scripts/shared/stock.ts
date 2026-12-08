/**
 * the state of the stock of an article as frontends read it (`sold_out`, `purchasable`, `stock_available`) - made
 * when an article is read (`article.shared.extend`), without imports, so the database layer can use it. the
 * checks, the reduction and the release of the stock are in hook/article/stock/
 */
export function getState(article: {
    stock?: number | string | null;
    stock_managed?: boolean | null;
    sold_out_manual?: boolean | null;
    published?: boolean | null;
}): {
    /** sold out by hand, or the stock is kept and less than one is left */
    sold_out: boolean;
    /** published and not sold out - whether it can be bought right now */
    purchasable: boolean;
    /** how many can be bought, null without a limit (the stock is not kept) */
    stock_available: number | null;
} {
    const managed = Boolean(article.stock_managed);
    const available = managed ? Math.max(0, Math.floor(Number(article.stock ?? 0))) : null;
    const soldOut = Boolean(article.sold_out_manual) || (managed && (available ?? 0) < 1);
    return {
        sold_out: soldOut,
        purchasable: Boolean(article.published) && !soldOut,
        stock_available: available
    };
}
