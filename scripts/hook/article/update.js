import { article, field } from "../../database/index.js";
const database = {
    article,
    field
};
import { initializeResource, updateResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
import { getResourceByKey } from "../../core/cache/core.js";
import { indexArticle } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexArticle
    }
};

import { triggerUpdate } from "../../linkage/server.js";
const linkage = {
    server: {
        triggerUpdate
    }
};
import { rebuildAliasMap } from "../../../routes/frontend/site.js";
import { extendableResources } from "../../database/article/shared.js";
import { updateExtendableResources } from "../../database/resource_has_resource/all.js";

/**
 *
 * @param {import("@hubsome/types").Article} articleData
 * @returns {Promise<import("@hubsome/types").Article>}
 */
export default async function (articleData) {
    try {
        if (!articleData) {
            throw "no article data provided";
        }
        const { uuid } = articleData;
        if (!uuid) {
            throw "missing uuid";
        }
        await database.article.data.update(articleData);
        await updateExtendableResources(
            "article",
            articleData,
            extendableResources
        );
        if (articleData.field && articleData?.field?.length > 0) {
            for (const { code, value } of articleData.field) {
                const fieldData = await database.field.data.getByCode(code, "article");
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
        }
        await updateResource("article", uuid);
        const articleDataUpdated = getResourceByKey("article", "uuid", uuid);
        await locale.dictionary.indexArticle(articleDataUpdated);
        for (const resource of ["locale", "promotion"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
        rebuildAliasMap();
        linkage.server.triggerUpdate("article");
        return articleDataUpdated;
    } catch (error) {
        throw error;
    }
}
