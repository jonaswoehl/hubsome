import { article, field, resource_has_resource } from "../../database/index.js";
const database = {
    article,
    field,
    resource_has_resource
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
import { extendableResources } from "../../database/article/shared.js";

export default async function (articleData) {
    console.log(articleData)
    try {
        if (!articleData) {
            throw "no article data provided"
        }
        for (const resource of ["tag", "child", "field"]) {
            if (articleData[resource] === undefined) {
                throw `missing ${resource}`
            }
        }
        const {
            uuid
        } = articleData;
        if (!uuid) {
            throw "missing uuid"
        }
        await database.article.data.update(articleData);
        for (const { resource, code } of extendableResources) {
            await database.resource_has_resource.all.update("article", uuid, code, articleData[code]?.map(function(item) {
                return {
                    target_resource_uuid: item,
                    target_resource: resource
                }
            }) ?? null)
        }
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
        console.log(error)
        throw error
    }
}