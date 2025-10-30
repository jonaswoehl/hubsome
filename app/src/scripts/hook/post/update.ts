import type { Post, PostUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import locale from "@src/scripts/locale/index.js";
import shared from "@src/scripts/shared/index.js";
import hook from "@src/scripts/hook/index.js";

export default async function (postData: PostUpdate): Promise<Post> {
    const { uuid, slug } = postData;
    const postCurrent = await database.post.data.get(uuid);
    if (!postCurrent) {
        throw `can not find post with uuid ${uuid}`;
    }
    if (postCurrent.slug !== slug) {
        shared.slug.validate(slug);
    }
    await database.post.data.update(postData);
    await database.resource_has_resource.all.updateExtendableResources(
        "post",
        postData,
        database.post.shared.extendableResources
    );
    const fieldExtracted = await hook["field/extract"]("post", postData);
    for (const { code, value } of fieldExtracted ?? []) {
        const fieldData = await database.field.data.getByCode(code, "post");
        if (!fieldData) {
            throw `field with code ${code} not found`;
        }
        await database.field.shared.updateResourceField(
            "post",
            uuid,
            value,
            fieldData
        );
    }
    await core.cache.core.updateResource("post", uuid);
    const postUpdated = core.cache.core.getResourceByKey<Post>(
        "post",
        "uuid",
        uuid
    );
    await locale.dictionary.indexSite("post", postUpdated);
    for (const resource of ["locale"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
    return postUpdated;
}
