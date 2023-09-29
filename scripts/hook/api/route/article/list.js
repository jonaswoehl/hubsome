import * as core from "../../../../core/index.js";
import { filterByQuery } from "../../../../shared/filter.js";

export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const articleValid = new Set();
        const { article } = core.cache.session.get(sessionId, apiData ? "api" : "frontend");
        if (!article) {
            return null
        }
        if (!apiData.article && !apiData.config.resource.article.filter?.query) {
            for (const item of getArticleRecusively(article)) {
                articleValid.add(item)
            }
        }

        if (apiData?.article) {
            for (const item of getArticleRecusively(apiData.article)) {
                articleValid.add(item)
            }
        }

        if (apiData.config.resource.article.filter?.query) {
            const filtered = filterByQuery(articleValid.size > 0 ? [...articleValid] : article, apiData.config.resource.article.filter.query);
            articleValid.clear();
            if (filtered) {
                for (const item of getArticleRecusively(filtered)) {
                    articleValid.add(item)
                }
            }
        }

        function getArticleRecusively(articleArray) {
            const result = [];
            for (const item of articleArray) {
                result.push(item)
                if (item.version && item.children) {
                    for (const child of item.children) {
                        result.push(child);
                    }
                }
            }
            return result
        }

        return articleValid.size > 0 ? [...articleValid].map(function(item) {
            return item.uuid
        }) : null
    } catch(error) {
        console.log(error)
        throw error
    }
}