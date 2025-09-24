import type { Post, PostInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import shared from "@src/scripts/shared/index.js";

export default async function (postData: PostInsert): Promise<Post> {
    const { slug, title, created_by } = postData;
    if (!slug) {
        throw "missing slug";
    }
    if (!title) {
        throw "missing title";
    }
    if (!created_by) {
        throw "missing created_by";
    }
    shared.slug.validate(slug);
    const uuid = await database.post.data.create(postData);
    await core.cache.core.addResource("post", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("post", "uuid", uuid);
}
