import type { Article, ArticleInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import { transaction } from "@src/scripts/database/setup/connection.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import shared from "@src/scripts/shared/index.js";
import { indexArticle } from "@src/scripts/locale/dictionary.js";

export default async function (articleData: ArticleInsert): Promise<Article> {
    if (!articleData) {
        throw "not article data provided";
    }
    const uuid = articleData.uuid ?? shared.uuid.create();
    articleData.uuid = uuid;
    // the values of the fields given with it - by their code (`{ "test": … }`) or as `field: [{ code, value }]`
    const fieldsExtracted = await hook["field/extract"]("article", articleData);
    // the article and the values of its fields are written together - or not at all
    await transaction(async function (client) {
        await database.article.data.create(articleData, client);
        await database.field.shared.updateResourceFields("article", uuid, fieldsExtracted, client);
    });
    await core.cache.core.addResource("article", uuid);
    await indexArticle(core.cache.core.getResourceByKey<Article>("article", "uuid", uuid));
    await core.cache.core.initializeResource("locale");
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey<Article>("article", "uuid", uuid);
}
