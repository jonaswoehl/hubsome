import { get } from "../promotion_has_resource/data.js";
import { get as getArticleData } from "../article/data.js";
import { extend as extendArticleShared } from "../article/shared.js";
import { markField } from "../field/shared.js";
const database = {
    article: {
        data: {
            get: getArticleData
        },
        shared: {
            extend: extendArticleShared
        }
    },
    promotion_has_resource: {
        data: {
            get
        }
    }
}

async function extend (promotionItem) {
    try {
        promotionItem.article = await database.promotion_has_resource.data.get(promotionItem.uuid, "article");
        if (promotionItem.article) {
            const articleData = [];
            for (const item of promotionItem.article) {
                const data = await database.article.data.get(item);
                await database.article.shared.extend(data);
                articleData.push(data)
            }
            promotionItem.article = articleData;
        }
        markField("promotion", promotionItem)
        promotionItem._resource = "promotion";
        return promotionItem
    } catch(error) {
        throw error
    }
}

export {
    extend
}