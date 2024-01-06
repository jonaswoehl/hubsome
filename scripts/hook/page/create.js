import { event } from "../../database/index.js";
import { page } from "../../database/index.js";
const database = {
    event,
    page
}
import * as shared from "../../shared/index.js";
import { validate } from "../../route/slug.js";
import { initializeDatabasePage } from "../../core/cache/core.js";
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
}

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
        await initializeDatabasePage();
        await core.cache.session.rebuild();
        await database.event.data.create("page", uuid, "create");
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}