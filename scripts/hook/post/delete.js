import { get, remove } from "../../database/post/data.js";
import { removePost } from "../../database/post_has_resource/tag.js"
import { initializeDatabaseFile, initializeDatabasePost } from "../../core/cache/core.js";
import { clear } from "../../core/cache/session.js";
import deleteForResource from "../file/media/delete-for-resource.js";

const core = {
    cache: {
        session: {
            clear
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
    postHasResource: {
        tag: {
            removePost
        }
    }
}

export default async function(uuid) {
    try {
        console.log("RUN POST DELETE", uuid)
        const postData = await database.post.data.get(uuid);
        if (!postData) {
            throw `post with uuid ${uuid} not found`
        }
        await database.post.data.remove(uuid);
        await database.postHasResource.tag.removePost(uuid);
        await initializeDatabasePost();
        await deleteForResource("post", uuid);
        await initializeDatabaseFile();
        core.cache.session.clear();
        return true
    } catch(error) {
        throw error
    }
}