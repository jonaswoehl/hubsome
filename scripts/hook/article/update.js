import { article, article_has_resource, field } from "../../database/index.js";
const database = {
    article,
    article_has_resource,
    field
}
import { initializeDatabaseLocale, initializeDatabasePromotion, updateDatabaseArticle } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import { getResourceByKey } from "../../core/cache/core.js";
import { indexArticle } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexArticle
    }
}

import { triggerUpdate } from "../../linkage/server.js";
const linkage = {
    server: {
        triggerUpdate
    }
}
import { rebuildAliasMap } from "../../../routes/frontend/site.js";

export default async function (articleData) {
    try {
        if (!articleData) {
            throw "no article data provided"
        }
        if (articleData.tag === undefined) {
            throw "missing tag"
        }
        if (articleData.article === undefined) {
            throw "missing article"
        }
        if (articleData.membership === undefined) {
            throw "missing membership"
        }
        if (articleData.field === undefined) {
            throw "missing field"
        }
        const {
            uuid
        } = articleData;
        if (!uuid) {
            throw "missing uuid"
        }
        await database.article.data.update(articleData);
        await database.article_has_resource.tag.update(uuid, articleData.tag);
        await database.article_has_resource.article.update(uuid, articleData.article);
        await database.article_has_resource.membership.update(uuid, articleData.membership);
        if (articleData?.field.length > 0) {
            for (const { code, value } of articleData.field) {
                const fieldData = await database.field.data.getByCode(code);
                if (!fieldData) {
                    throw `field with code ${code} not found`
                }
                await database.field.shared.updateResourceField("article", uuid, value, fieldData);
            }
        }
        await updateDatabaseArticle(uuid);
        const articleDataUpdated = getResourceByKey("article", "uuid", uuid);
        await locale.dictionary.indexArticle(articleDataUpdated);
        await initializeDatabaseLocale();
        await initializeDatabasePromotion();
        await core.cache.session.rebuild();
        rebuildAliasMap();
        linkage.server.triggerUpdate("article");
        return articleDataUpdated;
    } catch(error) {
        throw error
    }
}