import { event } from "../../database/index.js";
import { page } from "../../database/index.js";
const database = {
    event,
    page
}
import * as shared from "../../shared/index.js";
import { validate } from "../../route/slug.js";
import { addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeResource } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
}
import { indexSite } from "../../locale/dictionary.js";
const locale = {
    dictionary: {
        indexSite
    }
}

/**
 * 
 * @param {import("@hubsome/types").Page} pageData 
 * @returns {Promise<import("@hubsome/types").Page>} 
 */
export default async function(pageData) {
    try {
        const {
            slug
        } = pageData;
        if (!slug) {
            throw "missing slug"
        }
        validate(slug);
        const uuid = shared.uuid.create();
        pageData.uuid = uuid;
        await database.page.data.create(pageData);
        await addResource("page", uuid);
        await locale.dictionary.indexSite("page", pageData);
        await initializeResource("locale");
        await core.cache.session.rebuild();
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}