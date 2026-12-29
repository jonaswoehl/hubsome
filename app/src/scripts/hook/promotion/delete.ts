import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import hook from "@src/scripts/hook/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

export default async function (uuid: ResourceUUID): Promise<void> {
    await handleOnDelete("promotion", uuid);
    await database.promotion.data.remove(uuid);
    await hook["file/media/delete-for-resource"]("promotion", uuid, null, { event: false });
    for (const resource of ["file", "promotion"]) {
        await core.cache.core.initializeResource(resource);
    }
    await core.cache.session.rebuild();
}
