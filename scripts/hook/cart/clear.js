import setArticle from "./set-article.js";
const hook = {
    "cart/set-article": setArticle
};
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};

/**
 * clears all items in a cart but keeps the cart itself
 * @param {import("@hubsome/types").ResourceUUID} cartUuid
 */
export default async function (cartUuid) {
    try {
        await hook["cart/set-article"](cartUuid, null);
        await core.cache.session.rebuild("backend");
    } catch (error) {
        throw error;
    }
}
