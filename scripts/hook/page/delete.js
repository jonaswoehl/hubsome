import { get, remove } from "../../database/page/data.js";
import { clearBySourceResourceAndUuid } from "../../database/resource_has_resource/all.js";
import { initializeDatabaseFile, initializeDatabasePage } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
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
    resource_has_resource: {
        all: {
            clearBySourceResourceAndUuid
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
        await database.resource_has_resource.all.clearBySourceResourceAndUuid("page", uuid);
        await deleteForResource("page", uuid);
        await initializeDatabasePage();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}