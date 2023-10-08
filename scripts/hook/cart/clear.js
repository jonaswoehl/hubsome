import setArticle from "./set-article.js";
const hook = {
    "cart/set-article": setArticle
}
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (cartUuid) {
    try {
        await hook["cart/set-article"](cartUuid, null);
        await core.cache.session.rebuild("backend");
        return true
    } catch(error) {
        throw error
    }
}