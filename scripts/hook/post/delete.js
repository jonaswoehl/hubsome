import { get, remove } from "../../database/post/data.js";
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
    post: {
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
        const postData = await database.post.data.get(uuid);
        if (!postData) {
            throw `post with uuid ${uuid} not found`;
        }
        await database.post.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("post", uuid);
        await initializeResource("post");
        await deleteForResource("post", uuid);
        await initializeResource("file");
        await core.cache.session.rebuild();
    } catch (error) {
        throw error;
    }
}
