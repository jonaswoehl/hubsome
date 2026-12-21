import type { Context, ListenerTarget, SessionData } from "@src/types/index.js";

/**
 * takes one unit of an article out of the cart of the visitor - `option-uuid` the article, `option-identifier` the
 * cart, `option-all="true"` every unit of it. the counterpart of `@hubsome/cart/add-article`
 */
export default async function (
    target: ListenerTarget[],
    options: Record<string, any>,
    context: SessionData,
    utility: Context
) {
    const { client, hook, session, setTempValue } = utility;
    if (typeof options?.uuid !== "string" || !options.uuid) {
        throw "the article to remove is given as option-uuid";
    }
    const { resource, uuid } = session.getIssuer();
    const cartData = await hook["cart/initialize"](
        resource,
        uuid,
        options.identifier
    );
    if (options.all === true || options.all === "true") {
        await hook["cart/delete-article"](cartData.uuid, options.uuid);
    } else {
        await hook["cart/remove-article"](cartData.uuid, options.uuid);
    }
    setTempValue("cart_error", null);
    await client.refresh();
}
