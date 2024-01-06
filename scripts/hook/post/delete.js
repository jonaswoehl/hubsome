import { get, remove } from "../../database/post/data.js";
import { removePost } from "../../database/post_has_resource/data.js";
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
    post_has_resource: {
        data: {
            removePost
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
        await database.post_has_resource.data.removePost(uuid);
        await initializeDatabasePost();
        await deleteForResource("post", uuid);
        await initializeDatabaseFile();
        await core.cache.session.rebuild();
        return true
    } catch(error) {
        throw error
    }
}