import { get, update } from "../../database/page/data.js";
import { division, membership, role, tag, data } from "../../database/page_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    page: {
        data: {
            get,
            update
        }
    },
    page_has_resource: {
        data,
        division,
        membership,
        role,
        tag
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabasePage, initializeDatabaseNavigation } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePage,
            initializeDatabaseNavigation
        },
        session: {
            rebuild
        }
    }
}

export default async function(pageData) {
    try {
        const {
            uuid,
            slug
        } = pageData;
        const pageCurrent = await database.page.data.get(uuid);
        if (pageCurrent.slug !== slug) {
            validate(slug)
        }
        await database.page.data.update(pageData);
        for (const resource of ["division", "membership", "role", "tag", "policy"]) {
            await database.page_has_resource.data.update(uuid, resource, pageData[resource])
        }
        await core.cache.core.initializeDatabasePage();
        await core.cache.core.initializeDatabaseNavigation();
        await core.cache.session.rebuild();
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}