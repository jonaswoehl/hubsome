import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

import { StockError } from "@src/scripts/hook/article/stock/shared.js";

/**
 * adds an article to the cart of the visitor. an article that can not be bought (sold out, not enough in stock) is
 * not added - the temporary value `cart_error` tells the template why: `{ code, article_uuid, stock_available }`,
 * `code` is `sold_out` or `insufficient_stock`. it is cleared by the next article that is added
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    const { resource, uuid } = session.getIssuer();
    const cartData = await hook["cart/initialize"](
        resource,
        uuid,
        options.identifier
    );
    try {
        await hook["cart/add-article"](cartData.uuid, options.uuid);
        setTempValue("cart_error", null);
    } catch (error) {
        if (!(error instanceof StockError)) {
            throw error;
        }
        const data = error.data as { article_uuid: string; stock_available: number | null };
        setTempValue("cart_error", {
            code: error.reason,
            article_uuid: data.article_uuid,
            stock_available: data.stock_available
        });
    }
    await client.refresh();
}
