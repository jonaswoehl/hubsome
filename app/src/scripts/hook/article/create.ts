import type { Article, ArticleInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";
import { indexArticle } from "@src/scripts/locale/dictionary.js";

export default async function (articleData: ArticleInsert): Promise<Article> {
    if (!articleData) {
        throw "not article data provided";
    }
    const uuid = articleData.uuid ?? shared.uuid.create();
    articleData.uuid = uuid;
    await database.article.data.create(articleData);
    await core.cache.core.addResource("article", uuid);
    await indexArticle(core.cache.core.getResourceByKey<Article>("article", "uuid", uuid));
    await core.cache.core.initializeResource("locale");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Article>("article", "uuid", uuid);
}
