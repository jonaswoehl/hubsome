import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

import { StockError } from "@src/scripts/hook/article/stock/shared.js";

/**
 * sets how many units of the article `option-uuid` the cart `option-identifier` of the visitor holds - the value
 * of the input `amount` (or `option-amount`), 0 takes it out. an amount the stock does not have sets the temporary
 * value `cart_error` like `@hubsome/cart/add-article`
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    if (typeof options?.uuid !== "string" || !options.uuid) {
        throw "the article is given as option-uuid";
    }
    const input = (Array.isArray(target) ? target : [target]).find(item => item?.attributes?.name === "amount");
    const amount = Math.trunc(Number(input?.value ?? options.amount));
    if (!Number.isFinite(amount) || amount < 0) {
        setTempValue("cart_error", { code: "invalid_amount", article_uuid: options.uuid, stock_available: null });
        await client.refresh();
        return;
    }
    const { resource, uuid } = session.getIssuer();
    const cartData = await hook["cart/initialize"](resource, uuid, options.identifier);
    try {
        await hook["cart/set-amount"](cartData.uuid, options.uuid, amount);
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
