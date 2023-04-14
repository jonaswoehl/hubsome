import { initializeDatabaseCart } from "../../core/cache/core.js";
import * as database from "../../database/index.js";
import get from "./get.js";

export default async function(cartUuid, articleUuid) {
    try {
        const cartData = await get(cartUuid);
        await database.cartHasResource.article.addArticle(cartUuid, articleUuid);
        await initializeDatabaseCart();
        await updateSessionResourceCart(cartData.resource_uuid, cartData.resource);
        return
    } catch(error) {
        throw error
    }
}