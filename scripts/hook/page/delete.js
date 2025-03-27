import { get, remove } from "../../database/page/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
import { initializeResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";
const core = {
    cache: {
        session: {
            rebuild
        }
    }
};
const database = {
    page: {
        data: {
            get,
            remove
        }
    },
    resource_has_resource: {
        all: {
            removeResource
        }
    }
};

/**
 *
 * @param {import("@hubsome/types").ResourceUUID} uuid
 * @returns {Promise<void>}
 */
export default async function (uuid) {
    try {
        const pageData = await database.page.data.get(uuid);
        if (!pageData) {
            throw `page with uuid ${uuid} not found`;
        }
        if (pageData.default) {
            throw "trying to delete default page";
        }
        await database.page.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("page", uuid);
        await deleteForResource("page", uuid);
        for (const resource of ["page", "file"]) {
            await initializeResource(resource);
        }
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
