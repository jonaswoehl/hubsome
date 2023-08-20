import { get, update } from "../../database/post/data.js";
import { file, membership, tag, user } from "../../database/post_has_resource/index.js";
import { validate } from "../../route/slug.js";
const database = {
    post: {
        data: {
            get,
            update
        }
    },
    postHasResource: {
        file,
        membership,
        tag,
        user
    }
}
import { clear } from "../../core/cache/session.js";
import { initializeDatabasePost } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            initializeDatabasePost
        },
        session: {
            clear
        }
    }
}

export default async function(postData) {
    try {
        const {
            uuid,
            updated_by
        } = postData;
        if (!uuid) {
            throw "missing uuid"
        }
        if (!updated_by) {
            throw "updated_by user_uuid"
        }
        const postCurrent = await database.post.data.get(uuid);
        if (!postCurrent.slug !== slug) {
            validate(slug)
        }
        await database.post.data.update(postData);
        await core.cache.core.initializeDatabasePost();
        core.cache.session.clear();
        return true
    } catch(error) {
        throw error
    }
}