import * as apiHasResource from "../api_has_resource/index.js";
import * as article from "../article/index.js";
const database = {
    article,
    apiHasResource
}

async function extend(apiItem) {
    try {
        apiItem.config = apiItem.config && apiItem.config !== "" ? JSON.parse(apiItem.config) : null;
        apiItem.article = await database.apiHasResource.article.getArticle(apiItem.uuid);
        if (apiItem.article) {
            for (const item of apiItem.article) {
                await database.article.shared.extend(item);
            }
        }
        apiItem._resource = "api";
        return apiItem
    } catch (error) {
        throw error
    }
}

export {
    extend
}