import type {
    API,
    Article,
    ResourceUUID,
    SessionId
} from "@src/types/index.js";
import core from "../../../../core/index.js";
import { filterByQuery } from "../../../../shared/filter.js";

export default async function (
    apiData: API | null,
    sessionId: SessionId,
    query: Record<string, any>
): Promise<ResourceUUID[] | null> {
    try {
        if (arguments.length === 2) {
            apiData = null;
            sessionId = arguments[0];
            query = arguments[1];
        }
        const articleValid: Set<Article["uuid"]> = new Set();
        const sessionCache = core.cache.session.get(
            sessionId,
            apiData ? "api" : "frontend"
        );
        if (!sessionCache?.article) {
            return null;
        }
        const { article } = sessionCache;
        if (
            !apiData?.article &&
            !apiData?.config.resource.article?.filter?.query
        ) {
            for (const item of getArticleRecusively(article as Article[])) {
                articleValid.add(item.uuid);
            }
        }

        if (apiData?.article) {
            for (const item of getArticleRecusively(apiData.article)) {
                articleValid.add(item.uuid);
            }
        }

        if (apiData?.config.resource.article?.filter?.query) {
            const filtered = filterByQuery<Article>(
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

        function getArticleRecusively(articleArray: Article[]) {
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
