import type { ResourceUUID } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";
import { handleOnDelete } from "@src/scripts/hook/shared/on-delete.js";

/**
 * deletes an ai instance - its events stay, they are the history of its calls. if it was the default, no instance is
 * the default until one is chosen, unless a single active one is left, which is taken then
 */
export default async function (uuid: ResourceUUID): Promise<void> {
    if (!(await database.ai_instance.data.get(uuid))) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    await handleOnDelete("ai_instance", uuid);
    await database.ai_instance.data.remove(uuid);
    await core.cache.core.initializeResource("ai_instance");
    await core.cache.session.rebuild();
}
