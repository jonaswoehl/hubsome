import type { Article, ArticleUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";

import { indexArticle } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexArticle
    }
};

import linkage from "@src/scripts/linkage/index.js";
import { rebuildAliasMap } from "@src/routes/frontend/site.js";

export default async function (articleData: ArticleUpdate): Promise<Article> {
    if (!articleData) {
        throw "no article data provided";
    }
    const { uuid } = articleData;
    if (!uuid) {
        throw "missing uuid";
    }
    await database.article.data.update(articleData as ArticleUpdate);
    await database.resource_has_resource.all.updateExtendableResources(
        "article",
        articleData,
        database.article.shared.extendableResources
    );
    const fieldsExtracted = await hook["field/extract"]("article", articleData);
    for (const { code, value } of fieldsExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(
            code,
            "article"
        );
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            "article",
            uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.updateResource("article", uuid);
    const articleDataUpdated = core.cache.core.getResourceByKey<Article>(
        "article",
        "uuid",
        uuid
    );
    await locale.dictionary.indexArticle(articleDataUpdated);
    for (const resource of ["locale", "promotion"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    rebuildAliasMap();
    linkage.server.triggerUpdate("article");
    return articleDataUpdated;
}
