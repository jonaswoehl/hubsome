import type { AiInstance, AiInstanceUpdate } from "@src/types/index.js";

import database from "@src/scripts/database/index.js";
import core from "@src/scripts/core/index.js";

import { assertValid } from "./shared.js";

export default async function (aiInstanceData: AiInstanceUpdate): Promise<AiInstance> {
    const { uuid } = aiInstanceData;
    if (!(await database.ai_instance.data.get(uuid))) {
        throw `can not find ai instance with uuid ${uuid}`;
    }
    assertValid(aiInstanceData);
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
