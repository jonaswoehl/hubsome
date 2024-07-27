import { remove } from "../../database/business/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
const database = {
    business: {
        data: {
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
}
import { initializeDatabaseBusiness, initializeDatabaseFile } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
}

export default async function (uuid) {
    try {
        await database.business.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("business", uuid);
        await deleteForResource("business", uuid);
        await initializeDatabaseBusiness();
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch (error) {
        throw error
    }
}