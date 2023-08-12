import { get, remove } from "../../database/page/data.js";
import { remove as pageHasResourceRemove } from "../../database/page_has_resource/all.js";
import { initializeDatabasePage } from "../../core/cache/core.js";
import { clear } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            clear
        }
    }
}
const database = {
    page: {
        data: {
            get,
            remove
        }
    },
    pageHasResource: {
        all: {
            remove: pageHasResourceRemove
        }
    }
}

export default async function(uuid) {
    try {
        const pageData = await database.page.data.get(uuid);
        if (!pageData) {
            throw `page with uuid ${uuid} not found`
        }
        if (pageData.default) {
            throw "trying to delete default page"
        }
        await database.page.data.remove(uuid);
        await database.pageHasResource.all.remove(uuid);
        await initializeDatabasePage();
        core.cache.session.clear();
        return true
    } catch(error) {
        throw error
    }
}