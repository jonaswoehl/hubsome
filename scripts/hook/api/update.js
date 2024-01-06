import { update } from "../../database/api/data.js";
import { data } from "../../database/api_has_resource/index.js";
const database = {
    api: {
        data: {
            update
        }
    },
    api_has_resource: {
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
        await database.api_has_resource.data.update(uuid, "advisor", apiData.advisor);
        await database.api_has_resource.data.update(uuid, "article", apiData.article);
        await database.api_has_resource.data.update(uuid, "business", apiData.business);
        await database.api_has_resource.data.update(uuid, "cart", apiData.cart);
        await database.api_has_resource.data.update(uuid, "division", apiData.division);
        await database.api_has_resource.data.update(uuid, "file", apiData.file);
        await database.api_has_resource.data.update(uuid, "member", apiData.member);
        await database.api_has_resource.data.update(uuid, "membership", apiData.membership);
        await database.api_has_resource.data.update(uuid, "order", apiData.order);
        await database.api_has_resource.data.update(uuid, "page", apiData.page);
        await database.api_has_resource.data.update(uuid, "post", apiData.post);
        await database.api_has_resource.data.update(uuid, "role", apiData.role);
        await database.api_has_resource.data.update(uuid, "user", apiData.user);
        await initializeDatabaseApi();
        await core.cache.session.rebuild();
        return getResourceByKey("api", "uuid", uuid)
    } catch (error) {
        throw error
    }
}