import * as core from "../../../../core/index.js";
import { filterByQuery } from "../../../../shared/filter.js";

/**
 *
 * @param {import("@hubsome/types").API} apiData
 * @param {import("@hubsome/types").SessionId} sessionId
 * @param {object} query
 * @returns {Promise<import("@hubsome/types").ResourceUUID[] | null>}
 */
export default async function (apiData, sessionId, query) {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const articleValid = new Set();
        const { article } = core.cache.session.get(
            sessionId,
            apiData ? "api" : "frontend"
        );
        if (!article) {
            return null;
        }
        if (
            !apiData?.article &&
            !apiData?.config.resource.article.filter?.query
        ) {
            for (const item of getArticleRecusively(article)) {
                articleValid.add(item.uuid);
            }
        }

        if (apiData?.article) {
            for (const item of getArticleRecusively(apiData.article)) {
                articleValid.add(item.uuid);
            }
        }

        if (apiData?.config.resource.article.filter?.query) {
            const filtered = filterByQuery(
                articleValid.size > 0 ? [...articleValid] : article,
                apiData.config.resource.article.filter.query
            );
            articleValid.clear();
            if (filtered) {
                for (const item of getArticleRecusively(filtered)) {
                    articleValid.add(item.uuid);
                }
            }
        }

        function getArticleRecusively(articleArray) {
            const result = [];
            for (const item of articleArray) {
                result.push(item);
                if (item.version && item.child) {
                    for (const child of item.child) {
                        result.push(child);
                    }
                }
            }
            return result;
        }

        return articleValid.size > 0 ? [...articleValid] : null;
    } catch (error) {
        throw error;
    }
}
