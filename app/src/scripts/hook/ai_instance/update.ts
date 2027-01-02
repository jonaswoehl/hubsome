import type { AiInstance, AiInstanceUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { assertValid } from "./shared.js";

export default async function (aiInstanceData: AiInstanceUpdate): Promise<AiInstance> {
    const { uuid } = aiInstanceData;
    const current = await database.ai_instance.data.get(uuid);
    if (!current) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    // who it answers is told by both, of which only one may be given
    const { user_allowed = current.user_allowed, system_allowed = current.system_allowed } = aiInstanceData;
    assertValid({
        ...aiInstanceData,
        user_allowed,
        system_allowed
    });
    await database.ai_instance.data.update(aiInstanceData);
    if (aiInstanceData.default) {
        // only one instance is the default - the others are updated in the cache along with it
        await database.ai_instance.data.clearDefault(uuid);
        await core.cache.core.initializeResource("ai_instance");
    } else {
        await core.cache.core.updateResource("ai_instance", uuid);
    }
    await core.cache.session.rebuild();
    return core.cache.core.getResourceByKey("ai_instance", "uuid", uuid);
}
