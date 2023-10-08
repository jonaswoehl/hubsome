import { update } from "../../database/api/data.js";
import { data } from "../../database/api_has_resource/index.js";
const database = {
    api: {
        data: {
            update
        }
    },
    apiHasResource: {
        data
    }
}
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey, initializeDatabaseApi } from "../../core/cache/core.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (apiData) {
    try {
        const {
            uuid
        } = apiData;
        await database.api.data.update(apiData);
        await database.apiHasResource.data.update(uuid, "advisor", apiData.advisor);
        await database.apiHasResource.data.update(uuid, "article", apiData.article);
        await database.apiHasResource.data.update(uuid, "business", apiData.business);
        await database.apiHasResource.data.update(uuid, "cart", apiData.cart);
        await database.apiHasResource.data.update(uuid, "division", apiData.division);
        await database.apiHasResource.data.update(uuid, "file", apiData.file);
        await database.apiHasResource.data.update(uuid, "member", apiData.member);
        await database.apiHasResource.data.update(uuid, "membership", apiData.membership);
        await database.apiHasResource.data.update(uuid, "order", apiData.order);
        await database.apiHasResource.data.update(uuid, "page", apiData.page);
        await database.apiHasResource.data.update(uuid, "post", apiData.post);
        await database.apiHasResource.data.update(uuid, "role", apiData.role);
        await database.apiHasResource.data.update(uuid, "user", apiData.user);
        await initializeDatabaseApi();
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch (error) {
        throw error
    }
}