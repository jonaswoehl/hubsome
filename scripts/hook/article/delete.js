import { remove } from "../../database/article/data.js";
import { remove as sharedRemove } from "../../database/shared/data.js";
const database = {
    article: {
        data: {
            remove
        }
    }
}
import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}
import deleteForResource from "../file/media/delete-for-resource.js";

export default async function (articleUuid) {
    try {
        await database.article.data.remove(articleUuid);
        await sharedRemove(articleUuid, "article");
        await deleteForResource("article", articleUuid);
        for (const resource of ["article", "file"]) {
            await initializeResource(resource)
        }
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}