import { get, remove } from "../../database/post/data.js";
import { removeResource } from "../../database/resource_has_resource/all.js";
import { initializeDatabaseFile, initializeDatabasePost } from "../../core/cache/core.js";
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
}

export default async function(uuid) {
    try {
        const postData = await database.post.data.get(uuid);
        if (!postData) {
            throw `post with uuid ${uuid} not found`
        }
        await database.post.data.remove(uuid);
        await database.resource_has_resource.all.removeResource("post", uuid);
        await initializeDatabasePost();
        await deleteForResource("post", uuid);
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}