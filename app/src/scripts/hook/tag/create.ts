import type { Tag, TagInsert } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (tagData: TagInsert): Promise<Tag> {
    const uuid = await database.tag.data.create(tagData);
    await core.cache.core.addResource("tag", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("tag", "uuid", uuid);
}
