import { event } from "../../database/index.js";
import { post } from "../../database/index.js";
const database = {
    event,
    post
}
import * as shared from "../../shared/index.js";
import { validate } from "../../route/slug.js";
import { initializeDatabasePost } from "../../core/cache/core.js";
import { clear } from "../../core/cache/session.js";
import { getResourceByKey } from "../../core/cache/core.js";
const core = {
    cache: {
        core: {
            getResourceByKey
        },
        session: {
            clear
        }
    }
}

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
        await database.post.data.create(postData);
        await initializeDatabasePost();
        core.cache.session.clear();
        await database.event.data.create("post", uuid, "create");
        return getResourceByKey("page", "uuid", uuid)
    } catch(error) {
        throw error
    }
}