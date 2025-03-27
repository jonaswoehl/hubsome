import { article } from "../../database/index.js";
const database = {
    article
};
import * as shared from "../../shared/index.js";
import { addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").Article} articleData
 * @returns {Promise<import("@hubsome/types").Article>} the created dataset taken from the core cache
 */
export default async function (articleData) {
    try {
        if (!articleData) {
            throw "not article data provided";
        }
        const uuid = shared.uuid.create();
        articleData.uuid = uuid;
        await database.article.data.create(articleData);
        await addResource("article", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("article", "uuid", uuid);
    } catch (error) {
        throw error;
    }
}
