import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    const postData = await database.post.data.get(uuid);
    if (!postData) {
        throw `post with uuid ${uuid} not found`;
    }
    await handleOnDelete("post", uuid);
    await database.post.data.remove(uuid);
    await database.resource_has_resource.all.removeResource("post", uuid);
    await core.cache.core.initializeResource("post");
    await hook["file/media/delete-for-resource"]("post", uuid, null, { event: false });
    await core.cache.core.initializeResource("file");
    await core.cache.session.rebuild();
}
