import { article } from "../../database/index.js";
const database = {
    article
}
import * as shared from "../../shared/index.js";
import { initializeDatabaseArticle, addDatabaseArticle } from "../../core/cache/core.js";
import { clear, clearOnRefresh } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            clear,
            clearOnRefresh
        }
    }
}

export default async function(articleData) {
    try {
        if (!articleData) {
            throw "not article data provided"
        }
        const uuid = shared.uuid.create();
        articleData.uuid = uuid;
        await database.article.data.create(articleData);
        await addDatabaseArticle(uuid);
        core.cache.session.clearOnRefresh();
        return getResourceByKey("article", "uuid", uuid)
    } catch(error) {
        throw error
    }
}