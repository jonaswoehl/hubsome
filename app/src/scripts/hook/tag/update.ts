import type { Tag, TagUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

export default async function (tagData: TagUpdate): Promise<Tag> {
    const { uuid } = tagData;
    await database.tag.data.update(tagData);
    await core.cache.core.updateResource("tag", uuid);
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("tag", "uuid", uuid);
}
