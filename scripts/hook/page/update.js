import { get, update } from "../../database/page/data.js";
import { division, membership, role, tag } from "../../database/page_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    page: {
        data: {
            get,
            update
        }
    },
    pageHasResource: {
        division,
        membership,
        role,
        tag
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabasePage } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePage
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
            slug,
            division,
            membership,
            role,
            tag
        } = pageData;
        const pageCurrent = await database.page.data.get(uuid);
        if (pageCurrent.slug !== slug) {
            validate(slug)
        }
        await database.page.data.update(pageData);
        await database.pageHasResource.division.update(uuid, division);
        await database.pageHasResource.membership.update(uuid, membership);
        await database.pageHasResource.role.update(uuid, role);
        await database.pageHasResource.tag.update(uuid, tag);
        await core.cache.core.initializeDatabasePage();
        await core.cache.session.rebuild();
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}