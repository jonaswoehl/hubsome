import { event } from "../../database/index.js";
import { post } from "../../database/index.js";
const database = {
    event,
    post
}
import * as shared from "../../shared/index.js";
import { validate } from "../../route/slug.js";
import { addResource } from "../../core/cache/core.js";
import { rebuild } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            rebuild
        }
    }
}

/**
 * 
 * @param {import("@hubsome/types").Post} postData 
 * @returns {Promise<import("@hubsome/types").Post>}
 */
export default async function(postData) {
    try {
        const {
            slug,
            title,
            created_by
        } = postData;
        if (!slug) {
            throw "missing slug"
        }
        if (!title) {
            throw "missing title"
        }
        if (!created_by) {
            throw "missing created_by"
        }
        validate(slug);
        const uuid = shared.uuid.create();
        postData.uuid = uuid;
        await database.post.data.create(postData);
        await addResource("post", uuid);
        await core.cache.session.rebuild();
        return getResourceByKey("post", "uuid", uuid)
    } catch(error) {
        throw error
    }
}